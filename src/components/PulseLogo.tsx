import React from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const LOGO_TRANSPARENT = require('../../assets/pulse-logo-transparent.png');

interface PulseLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  style?: ViewStyle;
}

/**
 * Official PULSE logo component derived directly from the supplied source image.
 * Works cleanly on both dark (midnight black) and light themes without cropping or distortion.
 */
export const PulseLogo: React.FC<PulseLogoProps> = ({
  size = 44,
  showWordmark = false,
  showTagline = false,
  style,
}) => {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, style]}>
      <Image
        source={LOGO_TRANSPARENT}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="contain"
        accessibilityLabel="PULSE official logo"
      />
      {showWordmark ? (
        <View style={styles.textWrap}>
          <Text style={[styles.wordmark, { color: colors.text }]}>PULSE</Text>
          {showTagline ? (
            <Text style={[styles.tagline, { color: colors.textMuted }]}>
              TRACK · TRAIN · LEVEL UP
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  tagline: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 1,
  },
});
