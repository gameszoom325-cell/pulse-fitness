import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { CAMERA_EXERCISES } from '../../data/cameraExercises';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const CameraCalibrationScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'CameraCalibration'>>();
  const exercise =
    CAMERA_EXERCISES.find((e) => e.id === route.params.exerciseId) ?? CAMERA_EXERCISES[0];

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(exercise.recommendedCamera);

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Calibrate Camera</Text>
          <TouchableOpacity
            onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
          >
            <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.section, { color: colors.text, marginBottom: 4 }]}>
            {exercise.name}
          </Text>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginBottom: SPACING.md }]}>
            {exercise.cameraPositionHint}
          </Text>

          {!permission?.granted ? (
            <View style={[styles.permBox, { backgroundColor: colors.surface }]}>
              <Ionicons name="videocam-off-outline" size={34} color={colors.textMuted} />
              <Text style={[TYPOGRAPHY.subtitle, { color: colors.text, marginTop: 10 }]}>
                Camera Permission Needed
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, textAlign: 'center', marginTop: 6, lineHeight: 19 }]}>
                PULSE uses your camera only while you actively train. Footage is processed locally and never uploaded or stored.
              </Text>
              <Button
                title="Allow Camera Access"
                onPress={requestPermission}
                style={{ marginTop: 16, width: '100%' }}
              />
            </View>
          ) : (
            <View style={styles.previewWrap}>
              <CameraView style={styles.preview} facing={facing} />
              <View style={[styles.activePill, { backgroundColor: 'rgba(0,0,0,0.65)' }]}>
                <View style={[styles.dot, { backgroundColor: colors.accent }]} />
                <Text style={styles.pillText}>CAMERA ACTIVE · LOCAL ONLY</Text>
              </View>
            </View>
          )}

          <View style={styles.checklist}>
            {[
              'Good lighting facing your body',
              'Full body (shoulders to ankles) visible',
              'Clear safe floor space around you',
              exercise.cueStart,
            ].map((tip) => (
              <View key={tip} style={styles.checkRow}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.accent} />
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, flex: 1 }]}>
                  {tip}
                </Text>
              </View>
            ))}
          </View>

          <Button
            title="Start Live Tracking"
            onPress={() =>
              navigation.navigate('LivePoseTracking', {
                exerciseId: exercise.id,
                facing,
                useCamera: Boolean(permission?.granted),
              })
            }
            style={{ marginBottom: 10 }}
          />
          {!permission?.granted ? (
            <Button
              title="Continue Without Camera"
              variant="secondary"
              onPress={() =>
                navigation.navigate('LivePoseTracking', {
                  exerciseId: exercise.id,
                  facing,
                  useCamera: false,
                })
              }
            />
          ) : null}
        </ScrollView>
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
    paddingVertical: SPACING.md,
  },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  permBox: {
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  previewWrap: {
    height: 300,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: SPACING.lg,
  },
  preview: { flex: 1 },
  activePill: {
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
  dot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  checklist: { gap: 10, marginBottom: SPACING.xl },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
