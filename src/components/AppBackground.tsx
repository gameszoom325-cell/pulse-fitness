import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import type { BackgroundSlot } from '../theme/tokens';
import { useTheme } from '../theme/ThemeContext';

interface AppBackgroundProps {
  children: React.ReactNode;
  screen?: BackgroundSlot;
}

/**
 * Renders the clean theme surface or the user's private local gallery background
 * (app-wide or per-screen) with blur, brightness veil, positioning, and readability scrim.
 * Private gallery images stay strictly on-device and are never uploaded.
 */
export const AppBackground: React.FC<AppBackgroundProps> = ({ children, screen = 'global' }) => {
  const { colors, getEffectiveBackground } = useTheme();
  const bg = getEffectiveBackground(screen);

  if (!bg.uri) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {children}
      </View>
    );
  }

  // Simulate brightness adjustment smoothly on both Android & iOS without heavy GPU shaders
  const brightnessDarken = bg.brightness < 1 ? (1 - bg.brightness) * 0.7 : 0;
  const brightnessLighten = bg.brightness > 1 ? (bg.brightness - 1) * 0.35 : 0;

  return (
    <ImageBackground
      source={{ uri: bg.uri }}
      style={[styles.container, { backgroundColor: colors.background }]}
      resizeMode={bg.position}
      blurRadius={bg.blurRadius}
    >
      {brightnessDarken > 0 ? (
        <View style={[styles.overlay, { backgroundColor: '#000000', opacity: brightnessDarken }]} />
      ) : null}
      {brightnessLighten > 0 ? (
        <View style={[styles.overlay, { backgroundColor: '#FFFFFF', opacity: brightnessLighten }]} />
      ) : null}
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: colors.scrimBase,
            opacity: bg.scrimOpacity,
          },
        ]}
      />
      <View style={styles.content}>{children}</View>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  content: { flex: 1 },
});
