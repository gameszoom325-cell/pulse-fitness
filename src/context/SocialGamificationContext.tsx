import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '../config/supabase';
import { readJson, writeJson } from '../services/storage';
import type {
  AvatarConfig,
  BuddyStreak,
  DailyMysteryReward,
  FitnessGroup,
  Friendship,
  GroupChallengeType,
  LeaderboardCategory,
  LeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardScope,
  LeagueHistoryItem,
  LeagueTier,
  MissionProgress,
  MonthlyWrappedData,
  PublicUserSummary,
  StoryMission,
  TerritoryCell,
  VirtualPetState,
} from '../types/phase2';
import { toLocalDateKey } from '../utils/calculations';
import { generateId } from '../utils/formatters';
import {
  applyBuddyCheckIn,
  buildMissions,
  buildMonthlyWrapped,
  calculateEarnedXp,
  canAddGroupMember,
  computeLeagueTier,
  computeLevelInfo,
  computePetMood,
  evaluateStoryProgress,
  evaluateUnlockedBadges,
  extractTerritoryCellsFromPoints,
  generateDailyMysteryReward,
  MAX_GROUP_MEMBERS,
} from '../utils/gamification';
import { useAuth } from './AuthContext';
import { useData } from './DataContext';

const P2_KEYS = {
  STATE: (uid: string) => `pulse_v2:${uid}:state`,
};

interface PersistedPhase2State {
  bonusXp: number;
  avatarConfig: AvatarConfig;
  petState: VirtualPetState;
  lastRewardClaimDate: string | null;
  claimedRewards: DailyMysteryReward[];
  friendships: Friendship[];
  groups: FitnessGroup[];
  territories: TerritoryCell[];
  buddyStreaks: BuddyStreak[];
  leagueHistory: LeagueHistoryItem[];
}

const DEFAULT_AVATAR: AvatarConfig = {
  skinTone: '#E2B28F',
  hairStyle: 'short',
  outfitColor: '#10B981',
  accessory: 'headband',
};

const DEFAULT_PET: VirtualPetState = {
  species: 'fox',
  name: 'Pulse',
  xp: 0,
  level: 1,
  accessory: 'bandana',
  mood: 'resting',
};

const DEFAULT_STATE: PersistedPhase2State = {
  bonusXp: 0,
  avatarConfig: DEFAULT_AVATAR,
  petState: DEFAULT_PET,
  lastRewardClaimDate: null,
  claimedRewards: [],
  friendships: [],
  groups: [],
  territories: [],
  buddyStreaks: [],
  leagueHistory: [],
};

interface SocialGamificationContextValue {
  // Gamification
  totalXp: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  levelProgress: number;
  unlockedBadges: string[];
  missions: MissionProgress[];
  celebrationMessage: string | null;
  dismissCelebration: () => void;

  // Avatar & Pet
  avatarConfig: AvatarConfig;
  updateAvatar: (patch: Partial<AvatarConfig>) => Promise<void>;
  petState: VirtualPetState;
  updatePet: (patch: Partial<VirtualPetState>) => Promise<void>;

  // Daily Mystery Reward
  todaysReward: DailyMysteryReward;
  rewardClaimedToday: boolean;
  claimDailyReward: () => Promise<DailyMysteryReward | null>;

  // Weekly League
  leagueTier: LeagueTier;
  weeklyXp: number;
  leagueHistory: LeagueHistoryItem[];

  // Story Mode (Zombie Escape)
  storyProgress: {
    totalKm: number;
    unlockedMissions: StoryMission[];
    nextMission: StoryMission | null;
    progressToNext: number;
  };

  // Territories
  territories: TerritoryCell[];
  captureTerritoriesFromLatestGps: () => Promise<{ captured: number; message: string }>;

  // Friends & Buddy Streaks
  friendships: Friendship[];
  searchUsers: (query: string) => Promise<PublicUserSummary[]>;
  sendFriendRequest: (target: PublicUserSummary) => Promise<{ ok: boolean; error?: string }>;
  respondFriendRequest: (id: string, accept: boolean) => Promise<void>;
  removeFriend: (id: string) => Promise<void>;
  buddyStreaks: BuddyStreak[];
  startBuddyStreak: (friend: PublicUserSummary, goalLabel: string, dailyTargetSteps: number) => Promise<void>;
  checkInBuddyStreak: (id: string) => Promise<void>;

  // Groups (max 12 members)
  groups: FitnessGroup[];
  createGroup: (name: string, description: string) => Promise<{ ok: boolean; group?: FitnessGroup; error?: string }>;
  joinGroupByCode: (inviteCode: string) => Promise<{ ok: boolean; error?: string }>;
  leaveGroup: (groupId: string) => Promise<void>;
  updateGroupInfo: (groupId: string, patch: { name?: string; avatarUrl?: string | null }) => Promise<void>;
  createGroupChallenge: (groupId: string, title: string, type: GroupChallengeType, targetValue: number) => Promise<void>;
  postGroupMessage: (groupId: string, message: string) => Promise<void>;
  inviteFriendToGroup: (groupId: string, friend: PublicUserSummary) => Promise<{ ok: boolean; error?: string }>;

  // Leaderboards
  getLeaderboard: (
    category: LeaderboardCategory,
    scope: LeaderboardScope,
    period: LeaderboardPeriod
  ) => Promise<LeaderboardEntry[]>;

  // Monthly Wrapped
  monthlyWrapped: MonthlyWrappedData;

  // Realtime status
  realtimeConnected: boolean;
}

const SocialGamificationContext = createContext<SocialGamificationContextValue | null>(null);

export const SocialGamificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const {
    sessions,
    gpsActivities,
    dailyActivities,
    todayActivity,
    personalRecords,
    streak,
    weeklySeries,
  } = useData();
  const userId = user?.id ?? null;

  const [state, setState] = useState<PersistedPhase2State>(DEFAULT_STATE);
  const [celebrationMessage, setCelebrationMessage] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const prevLevelRef = useRef<number | null>(null);

  useEffect(() => {
    if (!userId) {
      setState(DEFAULT_STATE);
      return;
    }
    let active = true;
    readJson<PersistedPhase2State>(P2_KEYS.STATE(userId), DEFAULT_STATE).then((loaded) => {
      if (!active) return;
      setState({
        ...DEFAULT_STATE,
        ...loaded,
        avatarConfig: { ...DEFAULT_AVATAR, ...loaded?.avatarConfig },
        petState: { ...DEFAULT_PET, ...loaded?.petState },
      });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const persist = useCallback(
    async (updater: (prev: PersistedPhase2State) => PersistedPhase2State) => {
      setState((prev) => {
        const next = updater(prev);
        if (userId) {
          writeJson(P2_KEYS.STATE(userId), next).catch(() => undefined);
        }
        return next;
      });
    },
    [userId]
  );

  // Supabase Realtime channel for live groups, challenges, friendships, territories
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !userId) {
      setRealtimeConnected(false);
      return;
    }

    const channel = supabase
      .channel(`pulse-live-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_feed' }, () => {
        // Live update hook ready for connected Supabase deployments
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_challenges' }, () => {
        // Live update hook
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'territories' }, () => {
        // Live territory update hook
      })
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
      setRealtimeConnected(false);
    };
  }, [userId]);

  // Derived real XP & Level from verified Phase 1 activity
  const totalXp = useMemo(
    () =>
      calculateEarnedXp({
        sessions,
        gpsActivities,
        dailyActivities,
        personalRecords,
        bonusXp: state.bonusXp,
      }),
    [dailyActivities, gpsActivities, personalRecords, sessions, state.bonusXp]
  );

  const levelInfo = useMemo(() => computeLevelInfo(totalXp), [totalXp]);

  useEffect(() => {
    if (prevLevelRef.current !== null && levelInfo.level > prevLevelRef.current) {
      setCelebrationMessage(`Level Up! You reached Level ${levelInfo.level}.`);
    }
    prevLevelRef.current = levelInfo.level;
  }, [levelInfo.level]);

  const weeklyXp = useMemo(() => {
    const weekSteps = weeklySeries.reduce((sum, p) => sum + p.steps, 0);
    const weekKm = weeklySeries.reduce((sum, p) => sum + p.distanceM / 1000, 0);
    const weekWorkouts = weeklySeries.reduce((sum, p) => sum + p.workouts, 0);
    return Math.floor(weekSteps / 1000) * 15 + Math.round(weekKm * 50) + weekWorkouts * 65;
  }, [weeklySeries]);

  const leagueTier = useMemo(() => computeLeagueTier(weeklyXp), [weeklyXp]);

  const unlockedBadges = useMemo(
    () =>
      evaluateUnlockedBadges({
        sessions,
        gpsActivities,
        dailyActivities,
        personalRecords,
        streak,
        groupCount: state.groups.length,
        territoryCount: state.territories.length,
      }),
    [dailyActivities, gpsActivities, personalRecords, sessions, state.groups.length, state.territories.length, streak]
  );

  const missions = useMemo(() => {
    const weeklyDistanceKm = weeklySeries.reduce((sum, p) => sum + p.distanceM / 1000, 0);
    const weeklyWorkouts = weeklySeries.reduce((sum, p) => sum + p.workouts, 0);
    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthlyWorkouts = sessions.filter((s) => (s.completedAt ?? s.startedAt).startsWith(prefix)).length;
    return buildMissions({
      todaySteps: todayActivity.steps,
      weeklyDistanceKm,
      weeklyWorkouts,
      monthlyWorkouts,
    });
  }, [sessions, todayActivity.steps, weeklySeries]);

  const sessionsToday = useMemo(() => {
    const todayKey = toLocalDateKey();
    return sessions.filter((s) => toLocalDateKey(new Date(s.completedAt ?? s.startedAt)) === todayKey).length;
  }, [sessions]);

  const petState = useMemo<VirtualPetState>(() => {
    const petXp = Math.floor(totalXp * 0.6);
    const petLevel = Math.max(1, computeLevelInfo(petXp).level);
    return {
      ...state.petState,
      xp: petXp,
      level: petLevel,
      mood: computePetMood(todayActivity.steps, sessionsToday),
    };
  }, [sessionsToday, state.petState, todayActivity.steps, totalXp]);

  const totalRecordedKm = useMemo(
    () => gpsActivities.reduce((sum, g) => sum + g.distanceM / 1000, 0),
    [gpsActivities]
  );

  const storyProgress = useMemo(
    () => evaluateStoryProgress(totalRecordedKm),
    [totalRecordedKm]
  );

  const todayKey = toLocalDateKey();
  const todaysReward = useMemo(() => generateDailyMysteryReward(todayKey), [todayKey]);
  const rewardClaimedToday = state.lastRewardClaimDate === todayKey;

  const claimDailyReward = useCallback(async (): Promise<DailyMysteryReward | null> => {
    if (state.lastRewardClaimDate === todayKey) return null;
    await persist((prev) => ({
      ...prev,
      bonusXp: prev.bonusXp + (todaysReward.xpAmount ?? 0),
      lastRewardClaimDate: todayKey,
      claimedRewards: [todaysReward, ...prev.claimedRewards],
    }));
    setCelebrationMessage(`Reward Unlocked: ${todaysReward.title}!`);
    return todaysReward;
  }, [persist, state.lastRewardClaimDate, todayKey, todaysReward]);

  const updateAvatar = useCallback(
    async (patch: Partial<AvatarConfig>) => {
      await persist((prev) => ({
        ...prev,
        avatarConfig: { ...prev.avatarConfig, ...patch },
      }));
    },
    [persist]
  );

  const updatePet = useCallback(
    async (patch: Partial<VirtualPetState>) => {
      await persist((prev) => ({
        ...prev,
        petState: { ...prev.petState, ...patch },
      }));
    },
    [persist]
  );

  const captureTerritoriesFromLatestGps = useCallback(async () => {
    const latest = gpsActivities[0];
    if (!latest || latest.routePoints.length < 2) {
      return {
        captured: 0,
        message: 'Record a GPS walk or run first to capture eligible outdoor territory cells.',
      };
    }

    const result = extractTerritoryCellsFromPoints({
      points: latest.routePoints,
      ownerId: userId ?? 'local',
      ownerName: user?.displayName ?? 'Athlete',
      groupId: state.groups[0]?.id ?? null,
    });

    if (!result.verified) {
      return { captured: 0, message: result.warning ?? 'Route could not be verified.' };
    }

    const existingIds = new Set(state.territories.map((t) => t.cellId));
    const newlyAdded = result.cells.filter((c) => !existingIds.has(c.cellId));

    await persist((prev) => ({
      ...prev,
      territories: [...newlyAdded, ...prev.territories],
    }));

    if (newlyAdded.length > 0) {
      setCelebrationMessage(`Captured ${newlyAdded.length} new territory cell(s)!`);
    }

    return {
      captured: newlyAdded.length,
      message:
        newlyAdded.length > 0
          ? `Captured ${newlyAdded.length} verified territory cell(s) from your latest route.`
          : 'You already own all verified cells from your latest route.',
    };
  }, [gpsActivities, persist, state.groups, state.territories, user?.displayName, userId]);

  const searchUsers = useCallback(
    async (query: string): Promise<PublicUserSummary[]> => {
      const q = query.trim().toLowerCase();
      const supabase = getSupabaseClient();
      if (supabase && isSupabaseConfigured && q.length >= 2) {
        const { data } = await supabase
          .from('user_public_profiles')
          .select('*')
          .ilike('display_name', `%${q}%`)
          .neq('user_id', userId ?? '')
          .limit(20);

        if (data?.length) {
          return data.map((row: Record<string, unknown>) => ({
            userId: String(row.user_id),
            displayName: String(row.display_name ?? 'Athlete'),
            avatarUrl: (row.avatar_url as string | null) ?? null,
            countryCode: String(row.country_code ?? 'GLOBAL'),
            level: Number(row.level ?? 1),
            totalXp: Number(row.total_xp ?? 0),
            leagueTier: (row.league_tier as LeagueTier) ?? 'bronze',
            stepsThisWeek: 0,
            distanceKmThisWeek: 0,
            workoutsThisWeek: 0,
            shareActivityStats: Boolean(row.share_activity_stats),
            shareWorkoutHistory: Boolean(row.share_workout_history),
          }));
        }
      }
      return [];
    },
    [userId]
  );

  const sendFriendRequest = useCallback(
    async (target: PublicUserSummary) => {
      if (state.friendships.some((f) => f.friend.userId === target.userId)) {
        return { ok: false, error: 'Friend request already exists.' };
      }
      const id = generateId('fr');
      const newFriendship: Friendship = {
        id,
        requesterId: userId ?? 'local',
        addresseeId: target.userId,
        status: 'pending',
        direction: 'outgoing',
        friend: target,
        createdAt: new Date().toISOString(),
      };
      await persist((prev) => ({
        ...prev,
        friendships: [newFriendship, ...prev.friendships],
      }));
      const supabase = getSupabaseClient();
      if (supabase && userId) {
        await supabase.from('friendships').insert({
          requester_id: userId,
          addressee_id: target.userId,
          status: 'pending',
        }).then(() => undefined, () => undefined);
      }
      return { ok: true };
    },
    [persist, state.friendships, userId]
  );

  const respondFriendRequest = useCallback(
    async (id: string, accept: boolean) => {
      await persist((prev) => ({
        ...prev,
        friendships: prev.friendships.map((f) =>
          f.id === id ? { ...f, status: accept ? 'accepted' : 'rejected' } : f
        ),
      }));
    },
    [persist]
  );

  const removeFriend = useCallback(
    async (id: string) => {
      await persist((prev) => ({
        ...prev,
        friendships: prev.friendships.filter((f) => f.id !== id),
      }));
    },
    [persist]
  );

  const startBuddyStreak = useCallback(
    async (friend: PublicUserSummary, goalLabel: string, dailyTargetSteps: number) => {
      const created: BuddyStreak = {
        id: generateId('bs'),
        friendId: friend.userId,
        friendName: friend.displayName,
        goalLabel: goalLabel.trim() || 'Move together daily',
        dailyTargetSteps: Math.max(1000, dailyTargetSteps),
        streakDays: 0,
        myCheckedInToday: false,
        friendCheckedInToday: false,
        restDayFriendly: true,
        historyDates: [],
      };
      await persist((prev) => ({
        ...prev,
        buddyStreaks: [created, ...prev.buddyStreaks],
      }));
    },
    [persist]
  );

  const checkInBuddyStreak = useCallback(
    async (id: string) => {
      await persist((prev) => ({
        ...prev,
        buddyStreaks: prev.buddyStreaks.map((bs) =>
          bs.id === id ? applyBuddyCheckIn(bs, todayKey) : bs
        ),
      }));
    },
    [persist, todayKey]
  );

  const createGroup = useCallback(
    async (name: string, description: string) => {
      if (!name.trim()) return { ok: false, error: 'Group name is required.' };
      const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
      const groupId = generateId('grp');
      const now = new Date().toISOString();
      const group: FitnessGroup = {
        id: groupId,
        creatorId: userId ?? 'local',
        name: name.trim(),
        description: description.trim(),
        avatarUrl: null,
        inviteCode,
        maxMembers: MAX_GROUP_MEMBERS,
        members: [
          {
            userId: userId ?? 'local',
            displayName: user?.displayName ?? 'You',
            role: 'creator',
            stepsThisWeek: weeklySeries.reduce((s, p) => s + p.steps, 0),
            distanceKmThisWeek: weeklySeries.reduce((s, p) => s + p.distanceM / 1000, 0),
            workoutsThisWeek: weeklySeries.reduce((s, p) => s + p.workouts, 0),
            joinedAt: now,
          },
        ],
        challenges: [],
        achievements: [],
        feed: [
          {
            id: generateId('gf'),
            groupId,
            userId: userId ?? 'local',
            displayName: user?.displayName ?? 'You',
            message: `Created "${name.trim()}" (Code: ${inviteCode}).`,
            activityKind: 'join',
            createdAt: now,
          },
        ],
        createdAt: now,
      };
      await persist((prev) => ({ ...prev, groups: [group, ...prev.groups] }));
      return { ok: true, group };
    },
    [persist, user?.displayName, userId, weeklySeries]
  );

  const joinGroupByCode = useCallback(
    async (inviteCode: string) => {
      const code = inviteCode.trim().toUpperCase();
      if (!code) return { ok: false, error: 'Enter an invite code.' };

      const existing = state.groups.find((g) => g.inviteCode === code);
      if (existing) {
        if (existing.members.some((m) => m.userId === (userId ?? 'local'))) {
          return { ok: false, error: 'You are already a member of this group.' };
        }
        if (!canAddGroupMember(existing.members.length)) {
          return { ok: false, error: `This group is full (${MAX_GROUP_MEMBERS}/${MAX_GROUP_MEMBERS} members).` };
        }
      }

      const supabase = getSupabaseClient();
      if (supabase && userId) {
        const { data } = await supabase
          .from('groups')
          .select('id, name, max_members')
          .eq('invite_code', code)
          .maybeSingle();
        if (!data) {
          return { ok: false, error: 'No group found with that invite code.' };
        }
        const { error } = await supabase.from('group_members').insert({
          group_id: data.id,
          user_id: userId,
          role: 'member',
        });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      }

      return {
        ok: false,
        error: 'Connect Supabase (.env) to join remote groups by invite code. You can create a local group right now.',
      };
    },
    [state.groups, userId]
  );

  const leaveGroup = useCallback(
    async (groupId: string) => {
      await persist((prev) => ({
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
      }));
    },
    [persist]
  );

  const updateGroupInfo = useCallback(
    async (groupId: string, patch: { name?: string; avatarUrl?: string | null }) => {
      await persist((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId ? { ...g, ...patch } : g
        ),
      }));
    },
    [persist]
  );

  const inviteFriendToGroup = useCallback(
    async (groupId: string, friend: PublicUserSummary) => {
      const grp = state.groups.find((g) => g.id === groupId);
      if (!grp) return { ok: false, error: 'Group not found.' };
      if (!canAddGroupMember(grp.members.length)) {
        return { ok: false, error: `Maximum group size is ${MAX_GROUP_MEMBERS} members.` };
      }
      if (grp.members.some((m) => m.userId === friend.userId)) {
        return { ok: false, error: `${friend.displayName} is already in this group.` };
      }
      await persist((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                members: [
                  ...g.members,
                  {
                    userId: friend.userId,
                    displayName: friend.displayName,
                    role: 'member',
                    stepsThisWeek: friend.stepsThisWeek,
                    distanceKmThisWeek: friend.distanceKmThisWeek,
                    workoutsThisWeek: friend.workoutsThisWeek,
                    joinedAt: new Date().toISOString(),
                  },
                ],
                feed: [
                  {
                    id: generateId('gf'),
                    groupId,
                    userId: friend.userId,
                    displayName: friend.displayName,
                    message: `Joined the squad!`,
                    activityKind: 'join',
                    createdAt: new Date().toISOString(),
                  },
                  ...g.feed,
                ],
              }
        ),
      }));
      return { ok: true };
    },
    [persist, state.groups]
  );

  const createGroupChallenge = useCallback(
    async (groupId: string, title: string, type: GroupChallengeType, targetValue: number) => {
      const endsAt = new Date(Date.now() + 7 * 86400000).toISOString();
      const challenge = {
        id: generateId('gc'),
        groupId,
        title: title.trim() || 'Weekly Group Challenge',
        challengeType: type,
        targetValue: Math.max(1, targetValue),
        currentValue: 0,
        endsAt,
        completed: false,
      };
      await persist((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                challenges: [challenge, ...g.challenges],
                feed: [
                  {
                    id: generateId('gf'),
                    groupId,
                    userId: userId ?? 'local',
                    displayName: user?.displayName ?? 'You',
                    message: `Started challenge: ${challenge.title}`,
                    activityKind: 'challenge',
                    createdAt: new Date().toISOString(),
                  },
                  ...g.feed,
                ],
              }
        ),
      }));
    },
    [persist, user?.displayName, userId]
  );

  const postGroupMessage = useCallback(
    async (groupId: string, message: string) => {
      const text = message.trim();
      if (!text) return;
      await persist((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                feed: [
                  {
                    id: generateId('gf'),
                    groupId,
                    userId: userId ?? 'local',
                    displayName: user?.displayName ?? 'You',
                    message: text,
                    activityKind: 'workout',
                    createdAt: new Date().toISOString(),
                  },
                  ...g.feed,
                ],
              }
        ),
      }));
    },
    [persist, user?.displayName, userId]
  );

  const getLeaderboard = useCallback(
    async (
      category: LeaderboardCategory,
      scope: LeaderboardScope,
      period: LeaderboardPeriod
    ): Promise<LeaderboardEntry[]> => {
      const supabase = getSupabaseClient();
      if (supabase && isSupabaseConfigured) {
        let q = supabase
          .from('leaderboard_entries')
          .select('*')
          .eq('category', category)
          .eq('period', period)
          .eq('verified', true)
          .order('score', { ascending: false })
          .limit(50);

        if (scope === 'country') {
          q = q.eq('country_code', 'IN');
        }
        const { data } = await q;
        if (data?.length) {
          return data.map((row: Record<string, unknown>, idx: number) => ({
            userId: String(row.user_id),
            displayName: String(row.display_name ?? 'Athlete'),
            countryCode: String(row.country_code ?? 'GLOBAL'),
            score: Number(row.score ?? 0),
            verified: Boolean(row.verified),
            isCurrentUser: row.user_id === userId,
            rank: idx + 1,
          }));
        }
      }

      // Honest local score entry (never fabricates fake global competitors)
      const myScore = (() => {
        switch (category) {
          case 'daily_steps':
            return todayActivity.steps;
          case 'weekly_steps':
            return weeklySeries.reduce((s, p) => s + p.steps, 0);
          case 'monthly_steps':
            return Object.values(dailyActivities).reduce((s, d) => s + d.steps, 0);
          case 'running_distance':
            return Math.round(
              gpsActivities
                .filter((g) => g.activityType === 'run')
                .reduce((s, g) => s + g.distanceM / 1000, 0) * 10
            ) / 10;
          case 'walking_distance':
            return Math.round(
              gpsActivities
                .filter((g) => g.activityType === 'walk')
                .reduce((s, g) => s + g.distanceM / 1000, 0) * 10
            ) / 10;
          case 'workout_consistency':
            return streak;
          case 'total_workouts':
            return sessions.length;
          case 'group_challenges':
            return state.groups.reduce((s, g) => s + g.challenges.filter((c) => c.completed).length, 0);
        }
      })();

      return [
        {
          userId: userId ?? 'local',
          displayName: user?.displayName ?? 'You',
          countryCode: 'GLOBAL',
          score: myScore,
          verified: true,
          isCurrentUser: true,
          rank: 1,
        },
      ];
    },
    [dailyActivities, gpsActivities, sessions.length, state.groups, streak, todayActivity.steps, user?.displayName, userId, weeklySeries]
  );

  const monthlyWrapped = useMemo(
    () =>
      buildMonthlyWrapped({
        sessions,
        gpsActivities,
        dailyActivities,
        personalRecords,
        xpEarned: totalXp,
        unlockedBadgesCount: unlockedBadges.length,
        groupAchievementsCount: state.groups.reduce((s, g) => s + g.achievements.length, 0),
      }),
    [dailyActivities, gpsActivities, personalRecords, sessions, state.groups, totalXp, unlockedBadges.length]
  );

  const dismissCelebration = useCallback(() => setCelebrationMessage(null), []);

  const value = useMemo<SocialGamificationContextValue>(
    () => ({
      totalXp,
      level: levelInfo.level,
      currentLevelXp: levelInfo.currentLevelXp,
      nextLevelXp: levelInfo.nextLevelXp,
      levelProgress: levelInfo.progress,
      unlockedBadges,
      missions,
      celebrationMessage,
      dismissCelebration,
      avatarConfig: state.avatarConfig,
      updateAvatar,
      petState,
      updatePet,
      todaysReward,
      rewardClaimedToday,
      claimDailyReward,
      leagueTier,
      weeklyXp,
      leagueHistory: state.leagueHistory,
      storyProgress,
      territories: state.territories,
      captureTerritoriesFromLatestGps,
      friendships: state.friendships,
      searchUsers,
      sendFriendRequest,
      respondFriendRequest,
      removeFriend,
      buddyStreaks: state.buddyStreaks,
      startBuddyStreak,
      checkInBuddyStreak,
      groups: state.groups,
      createGroup,
      joinGroupByCode,
      leaveGroup,
      updateGroupInfo,
      createGroupChallenge,
      postGroupMessage,
      inviteFriendToGroup,
      getLeaderboard,
      monthlyWrapped,
      realtimeConnected,
    }),
    [
      totalXp,
      levelInfo,
      unlockedBadges,
      missions,
      celebrationMessage,
      dismissCelebration,
      state,
      updateAvatar,
      petState,
      updatePet,
      todaysReward,
      rewardClaimedToday,
      claimDailyReward,
      leagueTier,
      weeklyXp,
      storyProgress,
      captureTerritoriesFromLatestGps,
      searchUsers,
      sendFriendRequest,
      respondFriendRequest,
      removeFriend,
      startBuddyStreak,
      checkInBuddyStreak,
      createGroup,
      joinGroupByCode,
      leaveGroup,
      updateGroupInfo,
      createGroupChallenge,
      postGroupMessage,
      inviteFriendToGroup,
      getLeaderboard,
      monthlyWrapped,
      realtimeConnected,
    ]
  );

  return (
    <SocialGamificationContext.Provider value={value}>
      {children}
    </SocialGamificationContext.Provider>
  );
};

export function useSocialGamification(): SocialGamificationContextValue {
  const ctx = useContext(SocialGamificationContext);
  if (!ctx) throw new Error('useSocialGamification must be used within SocialGamificationProvider');
  return ctx;
}
