import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import {
  DEFAULT_PRIVACY_SETTINGS,
  DEFAULT_THEME_PREFERENCES,
  STORAGE_KEYS,
} from '../config/constants';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase';
import { readJson, removeKey, writeJson } from '../services/storage';
import { useTheme } from '../theme/ThemeContext';
import type { UserProfile } from '../types/database';
import { generateId } from '../utils/formatters';
import { validateEmail, validatePassword } from '../utils/validation';

interface LocalAccountRecord {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  message?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authMode: 'supabase' | 'local';
  signUp: (email: string, password: string, displayName: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  sendPasswordRecovery: (email: string) => Promise<AuthResult>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function createEmptyProfile(id: string, email: string, displayName: string): UserProfile {
  const now = new Date().toISOString();
  return {
    id,
    email,
    displayName: displayName.trim() || email.split('@')[0] || 'Athlete',
    avatarUrl: null,
    age: null,
    heightCm: null,
    weightKg: null,
    fitnessGoal: 'general_fitness',
    activityLevel: 'moderately_active',
    weightUnit: 'kg',
    distanceUnit: 'km',
    dailyStepGoal: 8000,
    dailyActiveMinutesGoal: 30,
    dailyCalorieGoal: 400,
    dailyDistanceGoalKm: 5,
    privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
    themePreferences: { ...DEFAULT_THEME_PREFERENCES },
    healthSyncEnabled: false,
    onboardingCompleted: false,
    createdAt: now,
    updatedAt: now,
  };
}

function mapSupabaseProfileRow(row: Record<string, unknown>, fallbackEmail: string): UserProfile {
  const now = new Date().toISOString();
  return {
    id: String(row.id),
    email: String(row.email ?? fallbackEmail),
    displayName: String(row.display_name ?? ''),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    heightCm: row.height_cm !== null && row.height_cm !== undefined ? Number(row.height_cm) : null,
    weightKg: row.weight_kg !== null && row.weight_kg !== undefined ? Number(row.weight_kg) : null,
    fitnessGoal: (row.fitness_goal as UserProfile['fitnessGoal']) ?? 'general_fitness',
    activityLevel: (row.activity_level as UserProfile['activityLevel']) ?? 'moderately_active',
    weightUnit: (row.weight_unit as UserProfile['weightUnit']) ?? 'kg',
    distanceUnit: (row.distance_unit as UserProfile['distanceUnit']) ?? 'km',
    dailyStepGoal: Number(row.daily_step_goal ?? 8000),
    dailyActiveMinutesGoal: Number(row.daily_active_minutes_goal ?? 30),
    dailyCalorieGoal: Number(row.daily_calorie_goal ?? 400),
    dailyDistanceGoalKm: Number(row.daily_distance_goal_km ?? 5),
    privacySettings: (row.privacy_settings as UserProfile['privacySettings']) ?? {
      ...DEFAULT_PRIVACY_SETTINGS,
    },
    themePreferences: (row.theme_preferences as UserProfile['themePreferences']) ?? {
      ...DEFAULT_THEME_PREFERENCES,
    },
    healthSyncEnabled: Boolean(row.health_sync_enabled),
    onboardingCompleted: Boolean(row.onboarding_completed),
    createdAt: String(row.created_at ?? now),
    updatedAt: String(row.updated_at ?? now),
  };
}

async function hashPassword(password: string, email: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `pulse_local_v1:${email.toLowerCase().trim()}:${password}`
  );
}

async function setLocalSessionToken(userId: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (userId) await writeJson(STORAGE_KEYS.LOCAL_USER_SESSION, userId);
    else await removeKey(STORAGE_KEYS.LOCAL_USER_SESSION);
    return;
  }
  if (userId) {
    await SecureStore.setItemAsync(STORAGE_KEYS.LOCAL_USER_SESSION, userId).catch(() => undefined);
  } else {
    await SecureStore.deleteItemAsync(STORAGE_KEYS.LOCAL_USER_SESSION).catch(() => undefined);
  }
}

async function getLocalSessionToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return readJson<string | null>(STORAGE_KEYS.LOCAL_USER_SESSION, null);
  }
  return SecureStore.getItemAsync(STORAGE_KEYS.LOCAL_USER_SESSION).catch(() => null);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const { applyPreferences } = useTheme();
  const authMode: 'supabase' | 'local' = isSupabaseConfigured ? 'supabase' : 'local';

  const hydrateSupabaseProfile = useCallback(
    async (userId: string, email: string, fallbackName?: string) => {
      const supabase = getSupabaseClient();
      if (!supabase) return null;

      const cached = await readJson<UserProfile | null>(STORAGE_KEYS.PROFILE(userId), null);
      if (cached) {
        setUser(cached);
        applyPreferences(cached.themePreferences);
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (data && !error) {
        const mapped = mapSupabaseProfileRow(data as Record<string, unknown>, email);
        setUser(mapped);
        applyPreferences(mapped.themePreferences);
        await writeJson(STORAGE_KEYS.PROFILE(userId), mapped);
        return mapped;
      }

      const fresh = cached ?? createEmptyProfile(userId, email, fallbackName ?? '');
      setUser(fresh);
      await writeJson(STORAGE_KEYS.PROFILE(userId), fresh);
      return fresh;
    },
    [applyPreferences]
  );

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseClient();

    async function init() {
      try {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          const sessionUser = data.session?.user;
          if (sessionUser && active) {
            await hydrateSupabaseProfile(
              sessionUser.id,
              sessionUser.email ?? '',
              String(sessionUser.user_metadata?.display_name ?? '')
            );
          }
        } else {
          const localUid = await getLocalSessionToken();
          if (localUid && active) {
            const cached = await readJson<UserProfile | null>(
              STORAGE_KEYS.PROFILE(localUid),
              null
            );
            if (cached) {
              setUser(cached);
              applyPreferences(cached.themePreferences);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    init();

    if (supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!session?.user) {
          setUser(null);
        } else {
          hydrateSupabaseProfile(
            session.user.id,
            session.user.email ?? '',
            String(session.user.user_metadata?.display_name ?? '')
          ).catch(() => undefined);
        }
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [applyPreferences, hydrateSupabaseProfile]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string): Promise<AuthResult> => {
      const emailErr = validateEmail(email);
      if (emailErr) return { ok: false, error: emailErr };
      const passErr = validatePassword(password);
      if (passErr) return { ok: false, error: passErr };

      const normalizedEmail = email.trim().toLowerCase();
      const supabase = getSupabaseClient();

      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) return { ok: false, error: error.message };
        if (data.user && data.session) {
          await hydrateSupabaseProfile(data.user.id, normalizedEmail, displayName);
          return { ok: true };
        }
        return {
          ok: true,
          message: 'Account created! Please check your email to confirm your address before signing in.',
        };
      }

      // Offline local account fallback (when Supabase env vars are not yet configured)
      const accounts = await readJson<LocalAccountRecord[]>(STORAGE_KEYS.LOCAL_ACCOUNTS, []);
      if (accounts.some((a) => a.email === normalizedEmail)) {
        return { ok: false, error: 'An account with this email already exists on this device.' };
      }

      const id = generateId('local_user');
      const passwordHash = await hashPassword(password, normalizedEmail);
      const record: LocalAccountRecord = {
        id,
        email: normalizedEmail,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      await writeJson(STORAGE_KEYS.LOCAL_ACCOUNTS, [...accounts, record]);

      const profile = createEmptyProfile(id, normalizedEmail, displayName);
      await writeJson(STORAGE_KEYS.PROFILE(id), profile);
      await setLocalSessionToken(id);
      setUser(profile);
      return { ok: true };
    },
    [hydrateSupabaseProfile]
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const emailErr = validateEmail(email);
      if (emailErr) return { ok: false, error: emailErr };
      if (!password) return { ok: false, error: 'Password is required.' };

      const normalizedEmail = email.trim().toLowerCase();
      const supabase = getSupabaseClient();

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) return { ok: false, error: error.message };
        if (data.user) {
          await hydrateSupabaseProfile(data.user.id, normalizedEmail);
        }
        return { ok: true };
      }

      const accounts = await readJson<LocalAccountRecord[]>(STORAGE_KEYS.LOCAL_ACCOUNTS, []);
      const account = accounts.find((a) => a.email === normalizedEmail);
      if (!account) {
        return { ok: false, error: 'No account found with that email address.' };
      }
      const passwordHash = await hashPassword(password, normalizedEmail);
      if (account.passwordHash !== passwordHash) {
        return { ok: false, error: 'Incorrect password.' };
      }

      const profile =
        (await readJson<UserProfile | null>(STORAGE_KEYS.PROFILE(account.id), null)) ??
        createEmptyProfile(account.id, normalizedEmail, '');
      await setLocalSessionToken(account.id);
      setUser(profile);
      applyPreferences(profile.themePreferences);
      return { ok: true };
    },
    [applyPreferences, hydrateSupabaseProfile]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    await setLocalSessionToken(null);
    setUser(null);
  }, []);

  const sendPasswordRecovery = useCallback(async (email: string): Promise<AuthResult> => {
    const emailErr = validateEmail(email);
    if (emailErr) return { ok: false, error: emailErr };
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        ok: true,
        message:
          'Connect your Supabase project (.env) to send live password recovery emails. Local offline accounts are stored securely on this device.',
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: 'pulse://auth/reset-password',
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: 'Password recovery instructions sent to your email.' };
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<AuthResult> => {
      if (!user) return { ok: false, error: 'Not signed in.' };
      const updated: UserProfile = {
        ...user,
        ...patch,
        privacySettings: patch.privacySettings ?? user.privacySettings,
        themePreferences: patch.themePreferences ?? user.themePreferences,
        updatedAt: new Date().toISOString(),
      };
      setUser(updated);
      await writeJson(STORAGE_KEYS.PROFILE(user.id), updated);

      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = await supabase.from('profiles').upsert({
          id: updated.id,
          email: updated.email,
          display_name: updated.displayName,
          avatar_url: updated.avatarUrl,
          age: updated.age,
          height_cm: updated.heightCm,
          weight_kg: updated.weightKg,
          fitness_goal: updated.fitnessGoal,
          activity_level: updated.activityLevel,
          weight_unit: updated.weightUnit,
          distance_unit: updated.distanceUnit,
          daily_step_goal: updated.dailyStepGoal,
          daily_active_minutes_goal: updated.dailyActiveMinutesGoal,
          daily_calorie_goal: updated.dailyCalorieGoal,
          daily_distance_goal_km: updated.dailyDistanceGoalKm,
          privacy_settings: updated.privacySettings,
          theme_preferences: updated.themePreferences,
          health_sync_enabled: updated.healthSyncEnabled,
          onboarding_completed: updated.onboardingCompleted,
        });
        if (error) {
          return {
            ok: true,
            message: 'Saved locally on device. Will sync when online.',
          };
        }
      }
      return { ok: true };
    },
    [user]
  );

  const deleteAccount = useCallback(async (): Promise<AuthResult> => {
    if (!user) return { ok: false, error: 'Not signed in.' };
    const uid = user.id;
    const supabase = getSupabaseClient();

    if (supabase) {
      const { error } = await supabase.rpc('delete_user_account');
      if (error) {
        return { ok: false, error: `Could not delete remote account: ${error.message}` };
      }
      await supabase.auth.signOut().catch(() => undefined);
    } else {
      const accounts = await readJson<LocalAccountRecord[]>(STORAGE_KEYS.LOCAL_ACCOUNTS, []);
      await writeJson(
        STORAGE_KEYS.LOCAL_ACCOUNTS,
        accounts.filter((a) => a.id !== uid)
      );
    }

    await Promise.all([
      removeKey(STORAGE_KEYS.PROFILE(uid)),
      removeKey(STORAGE_KEYS.CUSTOM_EXERCISES(uid)),
      removeKey(STORAGE_KEYS.ROUTINES(uid)),
      removeKey(STORAGE_KEYS.WORKOUT_SESSIONS(uid)),
      removeKey(STORAGE_KEYS.GPS_ACTIVITIES(uid)),
      removeKey(STORAGE_KEYS.DAILY_ACTIVITIES(uid)),
      removeKey(STORAGE_KEYS.PERSONAL_RECORDS(uid)),
      removeKey(STORAGE_KEYS.REMINDERS(uid)),
      removeKey(STORAGE_KEYS.SYNC_QUEUE(uid)),
      removeKey(STORAGE_KEYS.LAST_SYNCED(uid)),
      setLocalSessionToken(null),
    ]);

    setUser(null);
    return { ok: true };
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      loading,
      authMode,
      signUp,
      signIn,
      signOut,
      sendPasswordRecovery,
      updateProfile,
      deleteAccount,
    }),
    [user, loading, authMode, signUp, signIn, signOut, sendPasswordRecovery, updateProfile, deleteAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
