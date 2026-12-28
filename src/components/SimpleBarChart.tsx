import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export interface ChartBarDatum {
  label: string;
  value: number;
}

interface SimpleBarChartProps {
  data: ChartBarDatum[];
  height?: number;
  accentColor?: string;
  unitSuffix?: string;
}

export const SimpleBarChart: React.FC<SimpleBarChartProps> = ({
  data,
  height = 140,
  accentColor,
  unitSuffix = '',
}) => {
  const { colors } = useTheme();
  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const barColor = accentColor ?? colors.accent;

  return (
    <View>
      <View style={[styles.row, { height }]}>
        {data.map((item, idx) => {
          const ratio = Math.max(0.04, item.value / maxVal);
          const barHeight = Math.round(ratio * (height - 28));
          const isHighlight = idx === data.length - 1 && item.value > 0;
          return (
            <View key={`${item.label}_${idx}`} style={styles.col}>
              <Text style={[styles.valLabel, { color: colors.textMuted }]}>
                {item.value > 0 ? `${Math.round(item.value)}${unitSuffix}` : ''}
              </Text>
              <Svg width={20} height={height - 24}>
                <Rect
                  x={2}
                  y={height - 24 - barHeight}
                  width={16}
                  height={barHeight}
                  rx={6}
                  fill={item.value > 0 ? (isHighlight ? barColor : barColor) : colors.ringTrack}
                  opacity={item.value > 0 ? (isHighlight ? 1 : 0.65) : 0.5}
                />
              </Svg>
            </View>
          );
        })}
      </View>
      <View style={styles.labelsRow}>
        {data.map((item, idx) => (
          <Text
            key={`lbl_${item.label}_${idx}`}
            style={[
              styles.axisLabel,
              {
                color: idx === data.length - 1 ? colors.text : colors.textMuted,
              },
            ]}
          >
            {item.label}
          </Text>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  valLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
    height: 14,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 6,
  },
  axisLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
  },
});
