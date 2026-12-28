import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface CelebrationBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export const CelebrationBanner: React.FC<CelebrationBannerProps> = ({
  message,
  onDismiss,
}) => {
  const { colors } = useTheme();
  if (!message) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onDismiss}
      style={[styles.banner, { backgroundColor: colors.accent }]}
    >
      <Ionicons name="sparkles" size={18} color={colors.accentText} />
      <Text style={[styles.text, { color: colors.accentText }]}>{message}</Text>
      <View style={styles.close}>
        <Ionicons name="close" size={16} color={colors.accentText} />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
  },
  text: { flex: 1, fontSize: 13, fontWeight: '700' },
  close: { opacity: 0.85 },
});
