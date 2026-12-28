import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { CameraView, type CameraType } from 'expo-camera';
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { PoseSkeletonOverlay } from '../../components/PoseSkeletonOverlay';
import { ProgressRing } from '../../components/ProgressRing';
import { CAMERA_EXERCISES } from '../../data/cameraExercises';
import { triggerLightHaptic, triggerSuccessHaptic } from '../../services/feedback';
import { getPoseDetectorStatus } from '../../services/pose/poseDetector';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import { formatDuration } from '../../utils/formatters';
import { createTrackerState } from '../../utils/poseEngine';

export const LivePoseTrackingScreen: React.FC = () => {
  const { colors, customization } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'LivePoseTracking'>>();
  const exercise =
    CAMERA_EXERCISES.find((e) => e.id === route.params.exerciseId) ?? CAMERA_EXERCISES[0];

  const [facing, setFacing] = useState<CameraType>(route.params.facing ?? 'front');
  const [cameraOn, setCameraOn] = useState(route.params.useCamera);
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tracker, setTracker] = useState(() => createTrackerState(exercise.id));
  const [previewSize, setPreviewSize] = useState({ width: 320, height: 280 });
  const detector = getPoseDetectorStatus();

  // Pause camera cleanly when app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      if (exercise.targetType === 'hold_sec') {
        setTracker((prev) => ({
          ...prev,
          holdDurationSec: Math.min(exercise.defaultTarget * 5, prev.holdDurationSec + 1),
          formFeedback: 'Keep core braced and hips level.',
        }));
      }
    }, 1000);
    return () => clearInterval(t);
  }, [exercise.defaultTarget, exercise.targetType, paused]);

  const currentValue =
    exercise.targetType === 'hold_sec' ? tracker.holdDurationSec : tracker.repCount;
  const progress = Math.min(1, currentValue / Math.max(1, exercise.defaultTarget));

  const logRep = () => {
    triggerSuccessHaptic(customization.vibrationEnabled);
    setTracker((prev) => ({
      ...prev,
      repCount: prev.repCount + 1,
      formFeedback: exercise.cueGoodForm,
    }));
  };

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>{exercise.name}</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
              {formatDuration(elapsedSec)} · {paused ? 'PAUSED' : 'LIVE'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}>
            <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View
          style={[styles.cameraBox, { backgroundColor: colors.surface }]}
          onLayout={(e) =>
            setPreviewSize({
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            })
          }
        >
          {cameraOn ? (
            <>
              <CameraView style={StyleSheet.absoluteFill} facing={facing} />
              <PoseSkeletonOverlay
                frame={null}
                width={previewSize.width}
                height={previewSize.height}
              />
              <View style={[styles.liveBadge, { backgroundColor: 'rgba(0,0,0,0.68)' }]}>
                <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
                <Text style={styles.liveText}>CAMERA ACTIVE · ON-DEVICE</Text>
              </View>
            </>
          ) : (
            <View style={styles.noCam}>
              <Ionicons name="videocam-off-outline" size={32} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 8 }]}>
                Camera paused — local tracking only
              </Text>
            </View>
          )}
        </View>

        <View style={styles.hud}>
          <ProgressRing size={118} strokeWidth={10} progress={progress} color={colors.accent}>
            <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>
              {exercise.targetType === 'hold_sec'
                ? `${Math.round(tracker.holdDurationSec)}s`
                : tracker.repCount}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              of {exercise.defaultTarget}
            </Text>
          </ProgressRing>

          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[styles.pct, { color: colors.accent }]}>
              {Math.round(progress * 100)}% COMPLETE
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: colors.text, fontWeight: '600' }]}>
              {tracker.formFeedback}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              Consistency: {tracker.consistencyScore}% · Incomplete: {tracker.incompleteRepCount}
            </Text>
            {!detector.nativeModelLinked ? (
              <Text style={{ fontSize: 11, color: colors.warning }}>
                Auto-pose ML bridge not linked — tap +1 Rep to log manually.
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.controls}>
          {exercise.targetType === 'reps' ? (
            <Button title="+1 Rep" onPress={logRep} style={{ flex: 1 }} />
          ) : null}
          <Button
            title={paused ? 'Resume' : 'Pause'}
            variant="secondary"
            onPress={() => {
              triggerLightHaptic(customization.vibrationEnabled);
              setPaused((p) => !p);
            }}
            style={{ flex: 1 }}
          />
          <Button
            title={cameraOn ? 'Cam Off' : 'Cam On'}
            variant="ghost"
            onPress={() => setCameraOn((c) => !c)}
          />
        </View>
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
  noCam: { alignItems: 'center' },
  liveBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  liveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  hud: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  pct: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  controls: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    alignItems: 'center',
  },
});
