import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import type { TerritoryCell } from '../types/phase2';

interface TerritoryGridMapProps {
  cells: TerritoryCell[];
  currentUserId: string;
  height?: number;
}

export const TerritoryGridMap: React.FC<TerritoryGridMapProps> = ({
  cells,
  currentUserId,
  height = 190,
}) => {
  const { colors } = useTheme();
  const width = 320;

  if (cells.length === 0) {
    return (
      <View style={[styles.empty, { height, backgroundColor: colors.surface }]}>
        <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
          No territory cells captured yet
        </Text>
        <Text style={[styles.emptySub, { color: colors.textMuted }]}>
          Record a walk or run outdoors in safe public areas to claim grid cells.
        </Text>
      </View>
    );
  }

  const lats = cells.map((c) => c.centerLat);
  const lngs = cells.map((c) => c.centerLng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(0.004, maxLat - minLat);
  const spanLng = Math.max(0.004, maxLng - minLng);

  return (
    <View style={[styles.container, { height, backgroundColor: colors.surface }]}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {cells.map((cell) => {
          const x = 24 + ((cell.centerLng - minLng) / spanLng) * (width - 68);
          const y = height - 34 - ((cell.centerLat - minLat) / spanLat) * (height - 58);
          const mine = cell.ownerId === currentUserId;
          return (
            <Rect
              key={cell.cellId}
              x={x}
              y={y}
              width={20}
              height={20}
              rx={5}
              fill={mine ? colors.accent : colors.info}
              opacity={mine ? 0.85 : 0.6}
            />
          );
        })}
      </Svg>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        {cells.length} coarse grid cell(s) · Exact addresses hidden
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { borderRadius: 20, overflow: 'hidden', justifyContent: 'center' },
  empty: { borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  caption: { position: 'absolute', bottom: 10, right: 14, fontSize: 11, fontWeight: '500' },
});
