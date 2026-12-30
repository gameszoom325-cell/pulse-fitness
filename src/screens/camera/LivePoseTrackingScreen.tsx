import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getNativePoseCameraView,
  type CameraErrorNativeEvent,
  type ModelStatusNativeEvent,
  type PoseDetectedNativeEvent,
} from '../../../modules/pulse-pose-detector';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { PoseSkeletonOverlay } from '../../components/PoseSkeletonOverlay';
import { ProgressRing } from '../../components/ProgressRing';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { CAMERA_EXERCISES } from '../../data/cameraExercises';
import {
  speakCue,
  stopVoiceCues,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from '../../services/feedback';
import { getPoseDetectorStatus } from '../../services/pose/poseDetector';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { MuscleGroup, WorkoutSession, WorkoutSetLog } from '../../types/database';
import type { RootStackParamList } from '../../types/navigation';
import type { CalibrationProfile, PoseFrame } from '../../types/phase4';
import { estimateCaloriesFromMET } from '../../utils/calculations';
import { formatDuration, generateId } from '../../utils/formatters';
import {
  createTrackerState,
  DEFAULT_CALIBRATION,
  processPoseFrame,
} from '../../utils/poseEngine';

const EXERCISE_MUSCLE_MAP: Record<string, MuscleGroup> = {
  squats: 'Legs',
  push_ups: 'Chest',
  lunges: 'Legs',
  jumping_jacks: 'Cardio',
  bicep_curls: 'Biceps',
  shoulder_presses: 'Shoulders',
  sit_ups: 'Abs',
  planks: 'Abs',
};

export const LivePoseTrackingScreen: React.FC = () => {
  const { colors, customization } = useTheme();
  const { user } = useAuth();
  const { logWorkoutSession } = useData();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'LivePoseTracking'>>();

  const exercise =
    CAMERA_EXERCISES.find((e) => e.id === route.params.exerciseId) ?? CAMERA_EXERCISES[0];

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(
    route.params.facing ?? exercise.recommendedCamera
  );
  const [cameraOn, setCameraOn] = useState(route.params.useCamera);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [targetValue, setTargetValue] = useState(exercise.defaultTarget);
  const [completedSets, setCompletedSets] = useState<WorkoutSetLog[]>([]);
  const [tracker, setTracker] = useState(() => createTrackerState(exercise.id));
  const [liveFrame, setLiveFrame] = useState<PoseFrame | null>(null);
  const [previewSize, setPreviewSize] = useState({ width: 320, height: 340 });
  const [modelReady, setModelReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [calibration, setCalibration] = useState<CalibrationProfile>(DEFAULT_CALIBRATION);

  // Review / Manual correction modal before saving a set
  const [showReview, setShowReview] = useState(false);
  const [reviewCount, setReviewCount] = useState('0');
  const startedAtRef = useRef(new Date().toISOString());

  // Pop animation on every automatically detected rep
  const repScale = useRef(new Animated.Value(1)).current;
  const repFlash = useRef(new Animated.Value(0)).current;

  const NativePoseView = useMemo(() => getNativePoseCameraView(), []);
  const detectorStatus = useMemo(() => getPoseDetectorStatus(), []);
  const trackerRef = useRef(tracker);
  trackerRef.current = tracker;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const calRef = useRef(calibration);
  calRef.current = calibration;

  const triggerRepCelebration = useCallback(
    (newCount: number) => {
      repScale.setValue(1.32);
      repFlash.setValue(1);
      Animated.parallel([
        Animated.spring(repScale, {
          toValue: 1,
          friction: 4,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(repFlash, {
          toValue: 0,
          duration: 420,
          useNativeDriver: true,
        }),
      ]).start();
      triggerSuccessHaptic(customization.vibrationEnabled);
      speakCue(String(newCount), customization.notificationSoundEnabled);
    },
    [customization.notificationSoundEnabled, customization.vibrationEnabled, repFlash, repScale]
  );

  // Pause camera cleanly when app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPaused(true);
    });
    return () => {
      sub.remove();
      stopVoiceCues();
    };
  }, []);

  // Workout timer (never fakes plank duration when native AI is active)
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [paused]);

  const handlePoseDetected = useCallback(
    (event: PoseDetectedNativeEvent) => {
      if (pausedRef.current) return;
      const { detected, landmarks, timestampMs } = event.nativeEvent;

      if (!detected || !landmarks || Object.keys(landmarks).length === 0) {
        setLiveFrame(null);
        setTracker((prev) =>
          prev.trackingStatus === 'body_not_detected'
            ? prev
            : {
                ...prev,
                trackingStatus: 'body_not_detected',
                avgConfidence: 0,
                formFeedback: 'Body not detected — step into the camera frame.',
              }
        );
        return;
      }

      const next = processPoseFrame(
        trackerRef.current,
        landmarks,
        timestampMs || Date.now(),
        calRef.current
      );
      setLiveFrame(next.smoothedFrame ?? landmarks);
      setTracker(next);

      if (next.repCompletedThisFrame) {
        triggerRepCelebration(next.repCount);
      } else if (next.incompleteDetectedThisFrame) {
        triggerLightHaptic(customization.vibrationEnabled);
      }
    },
    [customization.vibrationEnabled, triggerRepCelebration]
  );

  const handleModelStatus = useCallback((event: ModelStatusNativeEvent) => {
    setModelReady(Boolean(event.nativeEvent.ready));
    if (!event.nativeEvent.ready && event.nativeEvent.message) {
      setCameraError(event.nativeEvent.message);
    } else {
      setCameraError(null);
    }
  }, []);

  const handleCameraError = useCallback((event: CameraErrorNativeEvent) => {
    setCameraError(event.nativeEvent.message);
  }, []);

  const currentValue =
    exercise.targetType === 'hold_sec'
      ? Math.round(tracker.holdDurationSec)
      : tracker.repCount;
  const progress = Math.min(1, currentValue / Math.max(1, targetValue));

  const statusLabel =
    tracker.trackingStatus === 'tracking'
      ? 'Tracking'
      : tracker.trackingStatus === 'reposition_camera'
        ? 'Reposition Camera'
        : 'Body Not Detected';

  const statusColor =
    tracker.trackingStatus === 'tracking'
      ? colors.accent
      : tracker.trackingStatus === 'reposition_camera'
        ? colors.warning
        : colors.danger;

  const openSetReview = () => {
    setPaused(true);
    setReviewCount(String(currentValue));
    setShowReview(true);
  };

  const confirmSaveSet = () => {
    const val = Math.max(0, Math.round(Number(reviewCount) || 0));
    if (val === 0) {
      setShowReview(false);
      setPaused(false);
      return;
    }
    const newSet: WorkoutSetLog = {
      id: generateId('camset'),
      exerciseId: `cam_${exercise.id}`,
      exerciseName: exercise.name,
      muscleGroup: EXERCISE_MUSCLE_MAP[exercise.id] ?? 'Full Body',
      setNumber: completedSets.length + 1,
      reps: exercise.targetType === 'reps' ? val : 0,
      weightKg: 0,
      durationSec: exercise.targetType === 'hold_sec' ? val : 0,
      restSec: 60,
      completed: true,
      isPersonalRecord: false,
      completedAt: new Date().toISOString(),
    };
    setCompletedSets((prev) => [...prev, newSet]);
    setTracker(createTrackerState(exercise.id));
    setShowReview(false);
    setPaused(false);
    triggerSuccessHaptic(customization.vibrationEnabled);
  };

  const finishAndSaveWorkout = async () => {
    const finalSets = [...completedSets];
    if (currentValue > 0) {
      finalSets.push({
        id: generateId('camset'),
        exerciseId: `cam_${exercise.id}`,
        exerciseName: exercise.name,
        muscleGroup: EXERCISE_MUSCLE_MAP[exercise.id] ?? 'Full Body',
        setNumber: finalSets.length + 1,
        reps: exercise.targetType === 'reps' ? currentValue : 0,
        weightKg: 0,
        durationSec: exercise.targetType === 'hold_sec' ? currentValue : 0,
        restSec: 60,
        completed: true,
        isPersonalRecord: false,
        completedAt: new Date().toISOString(),
      });
    }

    if (finalSets.length === 0) {
      Alert.alert('Discard Session?', 'No reps or sets were recorded yet.', [
        { text: 'Keep Training', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => navigation.goBack() },
      ]);
      return;
    }

    const met = exercise.id === 'jumping_jacks' ? 8.5 : exercise.id === 'planks' ? 4.0 : 6.0;
    const clientId = generateId('ws_ai');
    const session: WorkoutSession = {
      id: clientId,
      clientId,
      userId: user?.id ?? 'guest',
      routineId: null,
      name: `AI Camera · ${exercise.name}`,
      startedAt: startedAtRef.current,
      completedAt: new Date().toISOString(),
      durationSec: Math.max(1, elapsedSec),
      totalVolumeKg: 0,
      totalSets: finalSets.length,
      completedSets: finalSets.length,
      estimatedCalories: estimateCaloriesFromMET(met, user?.weightKg ?? null, elapsedSec),
      caloriesSource: 'estimated',
      notes: `Tracked via on-device pose engine (${modelReady ? 'MediaPipe Pose Landmarker' : 'manual review'}).`,
      sets: finalSets,
    };

    const { saved, newPrCount } = await logWorkoutSession(session);
    navigation.replace('WorkoutSummary', { session: saved, newPrCount });
  };

  const ensurePermission = async () => {
    const res = await requestPermission();
    if (res.granted) setCameraOn(true);
  };

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={finishAndSaveWorkout}>
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>{exercise.name}</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
              {formatDuration(elapsedSec)} · Sets: {completedSets.length} ·{' '}
              {paused ? 'PAUSED' : 'LIVE'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}>
            <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Camera Preview + Live Skeletal Overlay */}
        <View
          style={[styles.cameraBox, { backgroundColor: colors.surface }]}
          onLayout={(e) =>
            setPreviewSize({
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            })
          }
        >
          {!permission?.granted && cameraOn ? (
            <View style={styles.noCam}>
              <Ionicons name="videocam-off-outline" size={36} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.subtitle, { color: colors.text, marginTop: 10 }]}>
                Camera Permission Required
              </Text>
              <Button title="Grant Camera Access" onPress={ensurePermission} style={{ marginTop: 14 }} />
            </View>
          ) : cameraOn ? (
            <>
              {NativePoseView ? (
                <NativePoseView
                  style={StyleSheet.absoluteFill}
                  facing={facing}
                  active={!paused && cameraOn}
                  targetFps={15}
                  onPoseDetected={handlePoseDetected}
                  onModelStatus={handleModelStatus}
                  onCameraError={handleCameraError}
                />
              ) : (
                <CameraView style={StyleSheet.absoluteFill} facing={facing} />
              )}

              <PoseSkeletonOverlay
                frame={liveFrame}
                width={previewSize.width}
                height={previewSize.height}
              />

              {/* Flash ring overlay on rep completion */}
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    borderWidth: 5,
                    borderColor: colors.accent,
                    borderRadius: 24,
                    opacity: repFlash,
                  },
                ]}
              />

              {/* Top-left Tracking Status + Confidence Badge */}
              <View style={[styles.liveBadge, { backgroundColor: 'rgba(7,8,13,0.78)' }]}>
                <View style={[styles.dot, { backgroundColor: statusColor }]} />
                <Text style={styles.liveText}>
                  {statusLabel.toUpperCase()} · {Math.round(tracker.avgConfidence * 100)}%
                </Text>
              </View>

              {/* Top-right Local Privacy Indicator */}
              <View style={[styles.privacyBadge, { backgroundColor: 'rgba(7,8,13,0.72)' }]}>
                <Ionicons name="shield-checkmark" size={12} color={colors.accent} />
                <Text style={styles.privacyText}>ON-DEVICE</Text>
              </View>

              {/* Stage indicator */}
              <View style={[styles.stageBadge, { backgroundColor: 'rgba(7,8,13,0.72)' }]}>
                <Text style={styles.stageText}>
                  STAGE: {tracker.stage.toUpperCase()}
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.noCam}>
              <Ionicons name="videocam-off-outline" size={32} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 8 }]}>
                Camera paused — privacy protected
              </Text>
            </View>
          )}
        </View>

        {/* Rep Counter + Feedback HUD */}
        <View style={styles.hud}>
          <Animated.View style={{ transform: [{ scale: repScale }] }}>
            <ProgressRing size={118} strokeWidth={10} progress={progress} color={statusColor}>
              <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>
                {exercise.targetType === 'hold_sec' ? `${currentValue}s` : currentValue}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>of {targetValue}</Text>
            </ProgressRing>
          </Animated.View>

          <View style={{ flex: 1, gap: 5 }}>
            <Text style={[styles.pct, { color: statusColor }]}>
              {Math.round(progress * 100)}% · {modelReady ? 'MEDIAPIPE AI' : detectorStatus.modeLabel.toUpperCase()}
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.text, fontWeight: '600' }]}>
              {cameraError ?? tracker.formFeedback}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              Consistency: {tracker.consistencyScore}% · Partial: {tracker.incompleteRepCount}
            </Text>
            <View style={styles.calRow}>
              <TouchableOpacity
                onPress={() =>
                  setCalibration((c) => ({
                    ...c,
                    angleOffsetDeg: Math.max(-10, c.angleOffsetDeg - 5),
                  }))
                }
                style={[styles.calChip, { backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                  Strict
                </Text>
              </TouchableOpacity>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>
                Offset: {calibration.angleOffsetDeg >= 0 ? `+${calibration.angleOffsetDeg}` : calibration.angleOffsetDeg}°
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setCalibration((c) => ({
                    ...c,
                    angleOffsetDeg: Math.min(20, c.angleOffsetDeg + 5),
                  }))
                }
                style={[styles.calChip, { backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 11, color: colors.textSecondary, fontWeight: '600' }}>
                  Easy
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTargetValue((t) => t + 5)}
                style={[styles.calChip, { backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 11, color: colors.accent, fontWeight: '700' }}>
                  +5 Goal
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          <Button
            title={paused ? 'Resume' : 'Pause'}
            variant="secondary"
            onPress={() => {
              triggerLightHaptic(customization.vibrationEnabled);
              setPaused((p) => !p);
            }}
            style={{ flex: 1 }}
          />
          <Button title="Save Set" onPress={openSetReview} style={{ flex: 1 }} />
          <Button
            title={cameraOn ? 'Cam Off' : 'Cam On'}
            variant="ghost"
            onPress={() => setCameraOn((c) => !c)}
          />
        </View>

        {/* Review & Correct Rep Count Modal */}
        <Modal visible={showReview} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.backgroundSecondary }]}>
              <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>
                Review Set #{completedSets.length + 1}
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 4 }]}>
                Adjust detected {exercise.targetType === 'hold_sec' ? 'seconds' : 'reps'} if needed before saving to your workout history & PRs.
              </Text>
              <TextInput
                value={reviewCount}
                onChangeText={setReviewCount}
                keyboardType="number-pad"
                style={[
                  styles.reviewInput,
                  { backgroundColor: colors.surface, color: colors.text },
                ]}
              />
              <View style={styles.modalBtns}>
                <Button
                  title="Cancel"
                  variant="ghost"
                  onPress={() => {
                    setShowReview(false);
                    setPaused(false);
                  }}
                  style={{ flex: 1 }}
                />
                <Button title="Save Set" onPress={confirmSaveSet} style={{ flex: 1 }} />
              </View>
              <Button
                title="Finish & Save Entire Workout"
                variant="secondary"
                onPress={async () => {
                  setShowReview(false);
                  await finishAndSaveWorkout();
                }}
                style={{ marginTop: 10 }}
              />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  cameraBox: {
    flex: 1,
    marginHorizontal: SPACING.lg,
    marginVertical: SPACING.sm,
    borderRadius: 24,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noCam: { alignItems: 'center', paddingHorizontal: 24 },
  liveBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  privacyBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },
  privacyText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  stageBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stageText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  pct: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  calRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  calChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  controls: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalSheet: { borderRadius: 24, padding: SPACING.lg },
  reviewInput: {
    height: 56,
    borderRadius: 16,
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginVertical: SPACING.lg,
  },
  modalBtns: { flexDirection: 'row', gap: 10 },
});
