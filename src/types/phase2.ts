export interface PublicUserSummary {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  countryCode: string;
  level: number;
  totalXp: number;
  leagueTier: LeagueTier;
  stepsThisWeek: number;
  distanceKmThisWeek: number;
  workoutsThisWeek: number;
  shareActivityStats: boolean;
  shareWorkoutHistory: boolean;
  sharedRecentWorkouts?: Array<{
    name: string;
    durationSec: number;
    completedAt: string;
  }>;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  direction: 'incoming' | 'outgoing';
  friend: PublicUserSummary;
  createdAt: string;
}

export interface GroupMember {
  userId: string;
  displayName: string;
  role: 'creator' | 'member';
  stepsThisWeek: number;
  distanceKmThisWeek: number;
  workoutsThisWeek: number;
  joinedAt: string;
}

export type GroupChallengeType = 'steps' | 'distance_km' | 'workouts';

export interface GroupChallenge {
  id: string;
  groupId: string;
  title: string;
  challengeType: GroupChallengeType;
  targetValue: number;
  currentValue: number;
  endsAt: string;
  completed: boolean;
}

export interface GroupFeedItem {
  id: string;
  groupId: string;
  userId: string;
  displayName: string;
  message: string;
  activityKind: 'workout' | 'run' | 'walk' | 'challenge' | 'achievement' | 'join';
  createdAt: string;
}

export interface FitnessGroup {
  id: string;
  creatorId: string;
  name: string;
  description: string;
  avatarUrl: string | null;
  inviteCode: string;
  maxMembers: 12;
  members: GroupMember[];
  challenges: GroupChallenge[];
  achievements: string[];
  feed: GroupFeedItem[];
  createdAt: string;
}

export type LeaderboardCategory =
  | 'daily_steps'
  | 'weekly_steps'
  | 'monthly_steps'
  | 'running_distance'
  | 'walking_distance'
  | 'workout_consistency'
  | 'total_workouts'
  | 'group_challenges';

export type LeaderboardScope = 'global' | 'country' | 'friends';
export type LeaderboardPeriod = 'weekly' | 'monthly' | 'all_time';

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  countryCode: string;
  score: number;
  verified: boolean;
  isCurrentUser?: boolean;
  rank: number;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'activity' | 'workout' | 'social' | 'story' | 'streak';
}

export interface MissionProgress {
  id: string;
  title: string;
  cadence: 'daily' | 'weekly' | 'monthly';
  target: number;
  current: number;
  xpReward: number;
  completed: boolean;
}

export interface AvatarConfig {
  skinTone: string;
  hairStyle: 'short' | 'buzz' | 'ponytail' | 'wave';
  outfitColor: string;
  accessory: 'none' | 'headband' | 'glasses' | 'cape' | 'crown';
}

export interface AvatarAccessoryItem {
  id: AvatarConfig['accessory'];
  label: string;
  unlockLevel: number;
}

export type PetSpecies = 'fox' | 'panda' | 'owl' | 'cat';
export type PetMood = 'energized' | 'happy' | 'resting' | 'sleeping';

export interface VirtualPetState {
  species: PetSpecies;
  name: string;
  xp: number;
  level: number;
  accessory: 'none' | 'bandana' | 'collar' | 'stars';
  mood: PetMood;
}

export interface TerritoryCell {
  cellId: string;
  ownerId: string;
  ownerName: string;
  groupId: string | null;
  centerLat: number;
  centerLng: number;
  areaSqm: number;
  capturedAt: string;
  verified: boolean;
}

export interface StoryMission {
  id: string;
  chapter: number;
  title: string;
  character: string;
  requiredKm: number;
  summary: string;
  dialogue: string;
  rewardXp: number;
  rewardBadgeId?: string;
}

export interface DailyMysteryReward {
  id: string;
  dateKey: string;
  kind: 'xp' | 'avatar_item' | 'pet_item' | 'badge';
  title: string;
  description: string;
  xpAmount?: number;
  itemId?: string;
}

export interface BuddyStreak {
  id: string;
  friendId: string;
  friendName: string;
  goalLabel: string;
  dailyTargetSteps: number;
  streakDays: number;
  myCheckedInToday: boolean;
  friendCheckedInToday: boolean;
  restDayFriendly: boolean;
  historyDates: string[];
}

export type LeagueTier = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';

export interface LeagueHistoryItem {
  weekKey: string;
  tier: LeagueTier;
  weeklyXp: number;
  outcome: 'promoted' | 'maintained' | 'rest';
}

export interface MonthlyWrappedData {
  monthLabel: string;
  totalWorkouts: number;
  totalSteps: number;
  totalDistanceKm: number;
  mostActiveDayLabel: string;
  favoriteExercise: string;
  personalRecordsCount: number;
  xpEarned: number;
  unlockedBadgesCount: number;
  groupAchievementsCount: number;
}
