import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAuth } from '../../context/AuthContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

type AuthTab = 'login' | 'register' | 'recovery';

export const AuthScreen: React.FC = () => {
  const { colors } = useTheme();
  const { signIn, signUp, sendPasswordRecovery, authMode } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (tab === 'login') {
        const res = await signIn(email, password);
        if (!res.ok) setError(res.error ?? 'Could not sign in.');
      } else if (tab === 'register') {
        const res = await signUp(email, password, displayName);
        if (!res.ok) setError(res.error ?? 'Could not create account.');
        else if (res.message) setMessage(res.message);
      } else {
        const res = await sendPasswordRecovery(email);
        if (!res.ok) setError(res.error ?? 'Could not send recovery email.');
        else if (res.message) setMessage(res.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.brand}>
              <View style={[styles.pulseDot, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="pulse" size={30} color={colors.accent} />
              </View>
              <Text style={[TYPOGRAPHY.hero, { color: colors.text }]}>PULSE</Text>
              <Text style={[styles.tagline, { color: colors.textSecondary }]}>
                Private, minimalist fitness & activity tracking.
              </Text>
            </View>

            <View style={styles.tabs}>
              {(['login', 'register'] as const).map((t) => {
                const active = tab === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => {
                      setTab(t);
                      setError(null);
                      setMessage(null);
                    }}
                    style={[
                      styles.tabItem,
                      active && { borderBottomColor: colors.accent, borderBottomWidth: 2 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? colors.text : colors.textMuted },
                      ]}
                    >
                      {t === 'login' ? 'Sign In' : 'Create Account'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {tab === 'register' ? (
              <Input
                label="Display Name"
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="How should we call you?"
                autoCapitalize="words"
              />
            ) : null}

            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {tab !== 'recovery' ? (
              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="At least 8 characters"
                secureTextEntry
                autoCapitalize="none"
              />
            ) : null}

            {error ? (
              <Text style={[styles.feedback, { color: colors.danger }]}>{error}</Text>
            ) : null}
            {message ? (
              <Text style={[styles.feedback, { color: colors.accent }]}>{message}</Text>
            ) : null}

            <Button
              title={
                tab === 'login'
                  ? 'Sign In'
                  : tab === 'register'
                    ? 'Create Account'
                    : 'Send Recovery Link'
              }
              onPress={handleSubmit}
              loading={busy}
              style={styles.submitBtn}
            />

            <TouchableOpacity
              onPress={() => {
                setTab(tab === 'recovery' ? 'login' : 'recovery');
                setError(null);
                setMessage(null);
              }}
              style={styles.recoveryBtn}
            >
              <Text style={[styles.recoveryText, { color: colors.textSecondary }]}>
                {tab === 'recovery' ? 'Back to Sign In' : 'Forgot password?'}
              </Text>
            </TouchableOpacity>

            <View style={[styles.modeNote, { borderTopColor: colors.divider }]}>
              <Ionicons
                name={authMode === 'supabase' ? 'cloud-done-outline' : 'shield-checkmark-outline'}
                size={16}
                color={colors.textMuted}
              />
              <Text style={[styles.modeText, { color: colors.textMuted }]}>
                {authMode === 'supabase'
                  ? 'Connected to Supabase Auth with encrypted token storage.'
                  : 'Offline-first mode: accounts stay private on this device until you add Supabase keys in .env.'}
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  brand: {
    alignItems: 'flex-start',
    marginBottom: SPACING.xl,
  },
  pulseDot: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  tagline: {
    fontSize: 16,
    marginTop: 6,
    lineHeight: 22,
  },
  tabs: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: SPACING.lg,
  },
  tabItem: {
    paddingBottom: 10,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: SPACING.sm,
  },
  recoveryBtn: {
    alignSelf: 'center',
    marginTop: SPACING.md,
    padding: 8,
  },
  recoveryText: {
    fontSize: 14,
    fontWeight: '500',
  },
  feedback: {
    fontSize: 13,
    marginBottom: 10,
    lineHeight: 19,
  },
  modeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.xl,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  modeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
