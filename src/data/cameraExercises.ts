import type { CameraExerciseSpec, LandmarkName } from '../types/phase4';

export const MAX_COOP_PARTICIPANTS = 6;

export const REQUIRED_LANDMARKS: LandmarkName[] = [
  'nose',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
];

export const SKELETON_EDGES: Array<[LandmarkName, LandmarkName]> = [
  ['nose', 'left_shoulder'],
  ['nose', 'right_shoulder'],
  ['left_shoulder', 'right_shoulder'],
  ['left_shoulder', 'left_elbow'],
  ['left_elbow', 'left_wrist'],
  ['right_shoulder', 'right_elbow'],
  ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'],
  ['right_shoulder', 'right_hip'],
  ['left_hip', 'right_hip'],
  ['left_hip', 'left_knee'],
  ['left_knee', 'left_ankle'],
  ['right_hip', 'right_knee'],
  ['right_knee', 'right_ankle'],
];

export const CAMERA_EXERCISES: CameraExerciseSpec[] = [
  {
    id: 'squats',
    name: 'Squats',
    targetType: 'reps',
    defaultTarget: 15,
    primaryMuscles: 'Legs · Glutes · Core',
    cameraPositionHint: 'Place camera 2m away facing you or at a slight 45° angle.',
    cueStart: 'Stand tall with feet shoulder-width apart.',
    cueGoodForm: 'Lower hips to parallel, keep chest proud, then drive up.',
  },
  {
    id: 'push_ups',
    name: 'Push-Ups',
    targetType: 'reps',
    defaultTarget: 12,
    primaryMuscles: 'Chest · Triceps · Shoulders',
    cameraPositionHint: 'Place camera at floor level to your side showing full body.',
    cueStart: 'Hold a strong straight line from shoulders to ankles.',
    cueGoodForm: 'Bend elbows below 95° at the bottom and lock out smoothly.',
  },
  {
    id: 'lunges',
    name: 'Lunges',
    targetType: 'reps',
    defaultTarget: 12,
    primaryMuscles: 'Legs · Glutes · Balance',
    cameraPositionHint: 'Position camera at a 45° side angle to see both knees clearly.',
    cueStart: 'Step forward tall with core braced.',
    cueGoodForm: 'Drop front knee to ~90° and push cleanly back to standing.',
  },
  {
    id: 'jumping_jacks',
    name: 'Jumping Jacks',
    targetType: 'reps',
    defaultTarget: 20,
    primaryMuscles: 'Full Body · Cardio',
    cameraPositionHint: 'Frame full body with extra room above your raised hands.',
    cueStart: 'Start with arms at sides and feet together.',
    cueGoodForm: 'Raise wrists overhead while jumping feet wider than shoulders.',
  },
  {
    id: 'bicep_curls',
    name: 'Bicep Curls',
    targetType: 'reps',
    defaultTarget: 12,
    primaryMuscles: 'Biceps · Forearms',
    cameraPositionHint: 'Face the camera or angle slightly showing elbows and wrists.',
    cueStart: 'Pin elbows close to your ribs with arms extended.',
    cueGoodForm: 'Curl wrists up tightly and lower smoothly with full extension.',
  },
  {
    id: 'shoulder_presses',
    name: 'Shoulder Presses',
    targetType: 'reps',
    defaultTarget: 12,
    primaryMuscles: 'Shoulders · Triceps',
    cameraPositionHint: 'Face camera with headroom for overhead extension.',
    cueStart: 'Start with wrists near shoulder height.',
    cueGoodForm: 'Press overhead until arms are straight, lower back to shoulders.',
  },
  {
    id: 'planks',
    name: 'Planks',
    targetType: 'hold_sec',
    defaultTarget: 45,
    primaryMuscles: 'Abs · Core · Shoulders',
    cameraPositionHint: 'Place camera to your side at low height for spine alignment.',
    cueStart: 'Keep head, hips, and ankles aligned in a straight line.',
    cueGoodForm: 'Hold steady without letting your hips sag or pike upward.',
  },
];

export const COOP_QUICK_REACTIONS = ['🔥', '💪', '👏', '⚡', '🎯', '🙌'];

export const COOP_ENCOURAGEMENT_PRESETS = [
  'Keep pushing!',
  'Great pace!',
  'Halfway there!',
  'Strong finish!',
  'Awesome form!',
];
