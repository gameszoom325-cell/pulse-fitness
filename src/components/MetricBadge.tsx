import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import type { DataSourceKind } from '../types/database';

interface MetricBadgeProps {
  source: DataSourceKind;
}

/**
 * Clearly distinguishes measured sensor/GPS metrics from estimated calculations.
 */
export const MetricBadge: React.FC<MetricBadgeProps> = ({ source }) => {
  const { colors } = useTheme();
  const isMeasured = source === 'measured' || source === 'gps' || source === 'health_platform';
  const label =
    source === 'gps'
      ? 'GPS Measured'
      : source === 'health_platform'
        ? 'Health Sync'
        : source === 'measured'
          ? 'Measured'
          : source === 'manual'
            ? 'Manual'
            : 'Estimated';

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: isMeasured ? colors.accentSoft : colors.surfaceElevated },
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: isMeasured ? colors.accent : colors.textMuted },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
