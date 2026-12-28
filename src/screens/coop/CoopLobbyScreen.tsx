import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { useCoop } from '../../context/CoopContext';
import { MAX_COOP_PARTICIPANTS } from '../../data/cameraExercises';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const CoopLobbyScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { activeRoom, realtimeState, history } = useCoop();

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Co-op Lobby</Text>
          <Text
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: realtimeState === 'connected' ? colors.accent : colors.textMuted,
            }}
          >
            {realtimeState.toUpperCase()}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>Train Together Live</Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginTop: 6, marginBottom: SPACING.lg }]}>
            Up to {MAX_COOP_PARTICIPANTS} participants per room. Each participant uses their own device camera privately — only reps and progress are shared.
          </Text>

          {activeRoom ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('LiveCoopWorkout')}
              style={[styles.activeBox, { backgroundColor: colors.accentSoft }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.accent }}>
                  ACTIVE ROOM · {activeRoom.roomCode}
                </Text>
                <Text style={[TYPOGRAPHY.subtitle, { color: colors.text, marginTop: 2 }]}>
                  {activeRoom.name}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                  {activeRoom.participants.length}/{MAX_COOP_PARTICIPANTS} participants · {activeRoom.status}
                </Text>
              </View>
              <Ionicons name="play-circle" size={32} color={colors.accent} />
            </TouchableOpacity>
          ) : null}

          <Button
            title="Create Co-op Room"
            onPress={() => navigation.navigate('CreateRoom')}
            style={{ marginBottom: 12 }}
          />
          <Button
            title="Join with Room Code"
            variant="secondary"
            onPress={() => navigation.navigate('JoinRoom')}
            style={{ marginBottom: 12 }}
          />
          <Button
            title={`Co-op History (${history.length})`}
            variant="ghost"
            onPress={() => navigation.navigate('CoopHistory')}
          />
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
  activeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 16,
    marginBottom: SPACING.lg,
  },
});
