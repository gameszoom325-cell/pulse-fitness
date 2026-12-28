import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { useAuth } from '../../context/AuthContext';
import { useCoop } from '../../context/CoopContext';
import {
  COOP_ENCOURAGEMENT_PRESETS,
  COOP_QUICK_REACTIONS,
  MAX_COOP_PARTICIPANTS,
} from '../../data/cameraExercises';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';
import { formatDuration } from '../../utils/formatters';

export const LiveCoopWorkoutScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    activeRoom,
    realtimeState,
    toggleReady,
    startSession,
    togglePauseSession,
    advanceExercise,
    updateMyProgress,
    sendReaction,
    completeSession,
    leaveRoom,
  } = useCoop();

  const [elapsedSec, setElapsedSec] = useState(0);
  const myId = user?.id ?? 'local_user';

  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'active') return;
    const t = setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, [activeRoom?.status]);

  if (!activeRoom) {
    return (
      <AppBackground screen="workout">
        <SafeAreaView style={[styles.safe, { justifyContent: 'center', padding: SPACING.lg }]}>
          <Text style={[TYPOGRAPHY.section, { color: colors.text, textAlign: 'center' }]}>
            No active co-op room
          </Text>
          <Button
            title="Back to Lobby"
            onPress={() => navigation.goBack()}
            style={{ marginTop: 16 }}
          />
        </SafeAreaView>
      </AppBackground>
    );
  }

  const currentEx = activeRoom.exercises[activeRoom.currentExerciseIndex];
  const me = activeRoom.participants.find((p) => p.userId === myId);
  const teamReps = activeRoom.participants.reduce((s, p) => s + p.currentReps, 0);
  const teamPct = Math.min(100, Math.round((teamReps / Math.max(1, activeRoom.teamRepGoal)) * 100));

  const handleFinish = async () => {
    const result = await completeSession();
    if (result) {
      navigation.replace('CoopResults', { result });
    }
  };

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={async () => {
              await leaveRoom();
              navigation.goBack();
            }}
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>{activeRoom.name}</Text>
            <Text style={{ fontSize: 11, color: colors.accent, fontWeight: '700' }}>
              CODE: {activeRoom.roomCode} · {formatDuration(elapsedSec)} · {realtimeState.toUpperCase()}
            </Text>
          </View>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Team Progress Bar */}
          <View style={[styles.teamBox, { backgroundColor: colors.surface }]}>
            <View style={styles.teamHeader}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                TEAM REP GOAL
              </Text>
              <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '700' }}>
                {teamReps} / {activeRoom.teamRepGoal} ({teamPct}%)
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: colors.ringTrack }]}>
              <View style={[styles.barFill, { width: `${teamPct}%`, backgroundColor: colors.accent }]} />
            </View>
            {currentEx ? (
              <View style={styles.exRow}>
                <Text style={[TYPOGRAPHY.section, { color: colors.text }]}>
                  Now: {currentEx.name}
                </Text>
                <TouchableOpacity onPress={advanceExercise}>
                  <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>Next →</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {/* Session Controls */}
          <View style={styles.controls}>
            {activeRoom.status === 'lobby' ? (
              <>
                <Button
                  title={me?.isReady ? 'Ready ✓' : 'Mark Ready'}
                  variant={me?.isReady ? 'secondary' : 'primary'}
                  onPress={toggleReady}
                  style={{ flex: 1 }}
                />
                <Button title="Start Together" onPress={startSession} style={{ flex: 1 }} />
              </>
            ) : (
              <>
                <Button
                  title="+1 Rep"
                  onPress={() => updateMyProgress({ currentReps: (me?.currentReps ?? 0) + 1 })}
                  style={{ flex: 1 }}
                />
                <Button
                  title={activeRoom.status === 'paused' ? 'Resume' : 'Pause'}
                  variant="secondary"
                  onPress={togglePauseSession}
                />
                <Button title="Finish" variant="danger" onPress={handleFinish} />
              </>
            )}
          </View>

          {/* Local Camera Toggle (private, never streamed) */}
          <TouchableOpacity
            onPress={() => updateMyProgress({ cameraActive: !(me?.cameraActive ?? false) })}
            style={[styles.camToggle, { backgroundColor: colors.surface }]}
          >
            <Ionicons
              name={me?.cameraActive ? 'videocam' : 'videocam-off-outline'}
              size={18}
              color={me?.cameraActive ? colors.accent : colors.textMuted}
            />
            <Text style={{ color: colors.textSecondary, fontSize: 13, flex: 1 }}>
              {me?.cameraActive
                ? 'Local camera indicator ON (video stays private on device)'
                : 'Enable local camera badge (optional — no video streamed)'}
            </Text>
          </TouchableOpacity>

          {/* Participants */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            PARTICIPANTS ({activeRoom.participants.length}/{MAX_COOP_PARTICIPANTS})
          </Text>
          {activeRoom.participants.map((p) => (
            <View key={p.userId} style={[styles.partRow, { borderBottomColor: colors.divider }]}>
              <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>
                  {p.displayName.slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>
                  {p.displayName} {p.role === 'host' ? '(Host)' : ''}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  {p.isReady ? 'Ready' : 'Waiting'} · {p.connectionStatus}
                  {p.cameraActive ? ' · Cam Local' : ''}
                </Text>
              </View>
              <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>
                {p.currentReps} reps
              </Text>
            </View>
          ))}

          {/* Quick Reactions & Preset Encouragements */}
          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.lg }]}>
            QUICK REACTIONS
          </Text>
          <View style={styles.rxRow}>
            {COOP_QUICK_REACTIONS.map((emoji) => (
              <TouchableOpacity
                key={emoji}
                onPress={() => sendReaction('reaction', emoji)}
                style={[styles.rxBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ fontSize: 20 }}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {COOP_ENCOURAGEMENT_PRESETS.map((msg) => (
              <TouchableOpacity
                key={msg}
                onPress={() => sendReaction('encouragement', msg)}
                style={[styles.presetPill, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  {msg}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {activeRoom.reactions.slice(0, 5).map((r) => (
            <Text key={r.id} style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{r.displayName}: </Text>
              {r.content}
            </Text>
          ))}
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
    paddingVertical: SPACING.sm,
  },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  teamBox: { borderRadius: 20, padding: 16, marginBottom: SPACING.md },
  teamHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  barTrack: { height: 10, borderRadius: 999, overflow: 'hidden', marginBottom: 12 },
  barFill: { height: '100%', borderRadius: 999 },
  exRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  controls: { flexDirection: 'row', gap: 8, marginBottom: SPACING.md },
  camToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    marginBottom: SPACING.lg,
  },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  rxRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  rxBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: 8, paddingBottom: 10 },
  presetPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
});
