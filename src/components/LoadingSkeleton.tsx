import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

interface LoadingSkeletonProps {
  height?: number;
  width?: number | `${number}%`;
  borderRadius?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  height = 18,
  width = '100%',
  borderRadius = 10,
}) => {
  const { colors, customization } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (customization.animationPreference === 'none') {
      opacity.setValue(0.55);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.85, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [customization.animationPreference, opacity]);

  return (
    <View style={{ width }}>
      <Animated.View
        style={[
          styles.bar,
          { height, borderRadius, backgroundColor: colors.surfaceElevated, opacity },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { width: '100%', marginVertical: 4 },
});
