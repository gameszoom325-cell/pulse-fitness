import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { SKELETON_EDGES } from '../data/cameraExercises';
import { useTheme } from '../theme/ThemeContext';
import type { PoseFrame } from '../types/phase4';

interface PoseSkeletonOverlayProps {
  frame: PoseFrame | null;
  width: number;
  height: number;
}

export const PoseSkeletonOverlay: React.FC<PoseSkeletonOverlayProps> = ({
  frame,
  width,
  height,
}) => {
  const { colors } = useTheme();
  if (!frame || width <= 0 || height <= 0) return null;

  const joints = Object.values(frame).filter((lm) => lm && lm.confidence >= 0.45);

  return (
    <View style={[styles.overlay, { width, height }]} pointerEvents="none">
      <Svg width={width} height={height}>
        {SKELETON_EDGES.map(([aName, bName]) => {
          const a = frame[aName];
          const b = frame[bName];
          if (!a || !b || a.confidence < 0.45 || b.confidence < 0.45) return null;
          return (
            <Line
              key={`${aName}_${bName}`}
              x1={a.x * width}
              y1={a.y * height}
              x2={b.x * width}
              y2={b.y * height}
              stroke={colors.accent}
              strokeWidth={3.5}
              strokeLinecap="round"
              opacity={0.9}
            />
          );
        })}
        {joints.map((lm) =>
          lm ? (
            <Circle
              key={lm.name}
              cx={lm.x * width}
              cy={lm.y * height}
              r={5.5}
              fill={colors.text}
              stroke={colors.accent}
              strokeWidth={2}
            />
          ) : null
        )}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
