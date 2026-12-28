import type {
  AvatarAccessoryItem,
  BadgeDefinition,
  LeagueTier,
  PetSpecies,
  StoryMission,
} from '../types/phase2';

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'badge_first_workout',
    title: 'First Rep',
    description: 'Complete your first logged workout.',
    icon: 'barbell',
    category: 'workout',
  },
  {
    id: 'badge_first_run',
    title: 'Trail Starter',
    description: 'Finish your first GPS walk or run.',
    icon: 'navigate',
    category: 'activity',
  },
  {
    id: 'badge_10k_steps',
    title: '10K Club',
    description: 'Reach 10,000 steps in a single day.',
    icon: 'footsteps',
    category: 'activity',
  },
  {
    id: 'badge_5_workouts',
    title: 'Consistent Crew',
    description: 'Complete 5 total workout sessions.',
    icon: 'flame',
    category: 'workout',
  },
  {
    id: 'badge_streak_7',
    title: 'Weekly Flow',
    description: 'Maintain a 7-day active streak.',
    icon: 'ribbon',
    category: 'streak',
  },
  {
    id: 'badge_pr_hunter',
    title: 'Record Breaker',
    description: 'Set at least 1 personal record.',
    icon: 'trophy',
    category: 'workout',
  },
  {
    id: 'badge_group_founder',
    title: 'Squad Builder',
    description: 'Create or join a fitness group.',
    icon: 'people',
    category: 'social',
  },
  {
    id: 'badge_story_ch1',
    title: 'Outrun the Dawn',
    description: 'Complete Chapter 1 of Zombie Escape (1 km).',
    icon: 'shield-checkmark',
    category: 'story',
  },
  {
    id: 'badge_story_ch3',
    title: 'Safe Zone Runner',
    description: 'Unlock Chapter 3 of Zombie Escape (5 km).',
    icon: 'compass',
    category: 'story',
  },
  {
    id: 'badge_territory_scout',
    title: 'Grid Explorer',
    description: 'Capture your first outdoor territory cell.',
    icon: 'map',
    category: 'activity',
  },
];

export const AVATAR_SKIN_TONES = ['#F6D2B8', '#E2B28F', '#C68B59', '#9A633C', '#6B4226'];
export const AVATAR_OUTFIT_COLORS = ['#10B981', '#0EA5E9', '#F97316', '#8B5CF6', '#F43F5E', '#334155'];

export const AVATAR_ACCESSORIES: AvatarAccessoryItem[] = [
  { id: 'none', label: 'None', unlockLevel: 1 },
  { id: 'headband', label: 'Headband', unlockLevel: 1 },
  { id: 'glasses', label: 'Sport Shades', unlockLevel: 2 },
  { id: 'cape', label: 'Strider Cape', unlockLevel: 4 },
  { id: 'crown', label: 'Summit Crown', unlockLevel: 7 },
];

export const PET_SPECIES_OPTIONS: Array<{ value: PetSpecies; label: string; color: string }> = [
  { value: 'fox', label: 'Ember Fox', color: '#F97316' },
  { value: 'panda', label: 'Mochi Panda', color: '#64748B' },
  { value: 'owl', label: 'Scout Owl', color: '#8B5CF6' },
  { value: 'cat', label: 'Nova Cat', color: '#0EA5E9' },
];

export const PET_ACCESSORIES: Array<{ id: 'none' | 'bandana' | 'collar' | 'stars'; label: string; unlockLevel: number }> = [
  { id: 'none', label: 'None', unlockLevel: 1 },
  { id: 'bandana', label: 'Trail Bandana', unlockLevel: 1 },
  { id: 'collar', label: 'Glow Collar', unlockLevel: 2 },
  { id: 'stars', label: 'Star Aura', unlockLevel: 4 },
];

export const ZOMBIE_ESCAPE_MISSIONS: StoryMission[] = [
  {
    id: 'ze_1',
    chapter: 1,
    title: 'Radio Signal',
    character: 'Dr. Maya Chen',
    requiredKm: 1,
    summary: 'Pick up the emergency broadcast and jog past the outer fence.',
    dialogue: '“Runner, if you copy—the gate opens for ten minutes. Keep a steady pace and head east.”',
    rewardXp: 120,
    rewardBadgeId: 'badge_story_ch1',
  },
  {
    id: 'ze_2',
    chapter: 2,
    title: 'Bridge Crossing',
    character: 'Scout Eli',
    requiredKm: 3,
    summary: 'Cross the fog-covered river bridge before nightfall.',
    dialogue: '“I’ve cleared the north lane. Keep moving and watch your footing on the wet asphalt.”',
    rewardXp: 180,
  },
  {
    id: 'ze_3',
    chapter: 3,
    title: 'Supply Depot',
    character: 'Quartermaster Nia',
    requiredKm: 5,
    summary: 'Recover solar batteries from the abandoned athletic stadium.',
    dialogue: '“Five kilometres logged! Those batteries keep the safe zone lights running all week.”',
    rewardXp: 250,
    rewardBadgeId: 'badge_story_ch3',
  },
  {
    id: 'ze_4',
    chapter: 4,
    title: 'Whispering Pines',
    character: 'Dr. Maya Chen',
    requiredKm: 10,
    summary: 'Navigate the wooded trail and triangulate the rescue beacon.',
    dialogue: '“Signal strength is climbing. Your endurance is literally keeping this team alive.”',
    rewardXp: 400,
  },
  {
    id: 'ze_5',
    chapter: 5,
    title: 'Harbor Extraction',
    character: 'Captain Brooks',
    requiredKm: 18,
    summary: 'Complete the final push to the coastal shelter and secure the harbor.',
    dialogue: '“Beacon locked. Welcome to Haven Bay—mission complete, Runner!”',
    rewardXp: 650,
  },
];

export const LEAGUE_META: Record<
  LeagueTier,
  { label: string; color: string; minWeeklyXp: number; rewardLabel: string }
> = {
  bronze: { label: 'Bronze', color: '#CD7F32', minWeeklyXp: 0, rewardLabel: 'Starter Crest' },
  silver: { label: 'Silver', color: '#94A3B8', minWeeklyXp: 300, rewardLabel: 'Silver Aura (+50 XP)' },
  gold: { label: 'Gold', color: '#F59E0B', minWeeklyXp: 750, rewardLabel: 'Gold Frame (+100 XP)' },
  platinum: { label: 'Platinum', color: '#38BDF8', minWeeklyXp: 1400, rewardLabel: 'Platinum Wing (+175 XP)' },
  diamond: { label: 'Diamond', color: '#A78BFA', minWeeklyXp: 2200, rewardLabel: 'Diamond Crown (+250 XP)' },
};

export const LEAGUE_ORDER: LeagueTier[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
