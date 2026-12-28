import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline, Line } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';
import type { GpsPoint } from '../types/database';

interface RouteMapProps {
  points: GpsPoint[];
  height?: number;
}

/**
 * Lightweight open-source SVG GPS route visualizer.
 * Works reliably offline, in Expo Go, dev builds, and web without requiring paid map API keys.
 */
export const RouteMap: React.FC<RouteMapProps> = ({ points, height = 200 }) => {
  const { colors } = useTheme();
  const width = 320;
  const pad = 22;

  if (points.length < 2) {
    return (
      <View
        style={[
          styles.empty,
          { height, backgroundColor: colors.surface },
        ]}
      >
        <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
          {points.length === 1 ? 'GPS signal locked' : 'Waiting for GPS route'}
        </Text>
        <Text style={[styles.emptySub, { color: colors.textMuted }]}>
          Start moving outdoors to draw your live path
        </Text>
      </View>
    );
  }

  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const spanLat = Math.max(0.0002, maxLat - minLat);
  const spanLng = Math.max(0.0002, maxLng - minLng);

  const project = (p: GpsPoint) => {
    const x = pad + ((p.longitude - minLng) / spanLng) * (width - pad * 2);
    const y = height - pad - ((p.latitude - minLat) / spanLat) * (height - pad * 2);
    return { x, y };
  };

  const projected = points.map(project);
  const polyPoints = projected.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
  const start = projected[0];
  const end = projected[projected.length - 1];

  return (
    <View style={[styles.container, { height, backgroundColor: colors.surface }]}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Subtle grid guides */}
        {[0.25, 0.5, 0.75].map((r) => (
          <Line
            key={r}
            x1={0}
            y1={height * r}
            x2={width}
            y2={height * r}
            stroke={colors.divider}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        ))}
        <Polyline
          points={polyPoints}
          fill="none"
          stroke={colors.accent}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={start.x} cy={start.y} r={5} fill={colors.text} />
        <Circle cx={end.x} cy={end.y} r={7} fill={colors.accent} stroke={colors.background} strokeWidth={2} />
      </Svg>
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: colors.textMuted }]}>
          {points.length} GPS points · Start ●  Live ◉
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  empty: {
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
  emptySub: { fontSize: 13, textAlign: 'center' },
  legend: {
    position: 'absolute',
    bottom: 10,
    right: 14,
  },
  legendText: { fontSize: 11, fontWeight: '500' },
});
