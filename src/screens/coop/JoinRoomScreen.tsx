import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useCoop } from '../../context/CoopContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { RootStackParamList } from '../../types/navigation';

export const JoinRoomScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { joinRoomByCode } = useCoop();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const handleJoin = async () => {
    setBusy(true);
    try {
      const res = await joinRoomByCode(code);
      if (!res.ok) Alert.alert('Could Not Join', res.error ?? 'Invalid code.');
      else navigation.replace('LiveCoopWorkout');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppBackground screen="workout">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Join Co-op Room</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.content}>
          <Text style={[TYPOGRAPHY.title, { color: colors.text, marginBottom: 6 }]}>
            Enter Room Code
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary, marginBottom: SPACING.lg }]}>
            Ask your friend for the 6-character code shown in their live room.
          </Text>

          <Input
            label="Room Code"
            value={code}
            onChangeText={setCode}
            placeholder="e.g. A7K9P2"
            autoCapitalize="characters"
            autoCorrect={false}
          />
          <Button title="Join Room" onPress={handleJoin} loading={busy} />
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
    paddingVertical: SPACING.md,
  },
  content: { flex: 1, paddingHorizontal: SPACING.lg, paddingTop: SPACING.xl },
});
