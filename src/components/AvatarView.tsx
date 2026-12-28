import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import type { AvatarConfig } from '../types/phase2';

interface AvatarViewProps {
  config: AvatarConfig;
  level: number;
  size?: number;
}

export const AvatarView: React.FC<AvatarViewProps> = ({ config, level, size = 120 }) => {
  const showAura = level >= 3;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {/* Level aura */}
        {showAura ? (
          <Circle cx={60} cy={60} r={54} fill={config.outfitColor} opacity={0.18} />
        ) : null}
        <Circle cx={60} cy={60} r={46} fill="rgba(255,255,255,0.06)" />

        {/* Cape accessory behind shoulders */}
        {config.accessory === 'cape' ? (
          <Path d="M32 68 L22 108 L98 108 L88 68 Z" fill="#F43F5E" opacity={0.85} />
        ) : null}

        {/* Shoulders / outfit */}
        <Path d="M28 106 C28 76, 92 76, 92 106 Z" fill={config.outfitColor} />

        {/* Head */}
        <Circle cx={60} cy={48} r={22} fill={config.skinTone} />

        {/* Hair styles */}
        {config.hairStyle === 'short' ? (
          <Path d="M38 45 C38 24, 82 24, 82 45 C75 34, 45 34, 38 45 Z" fill="#1E293B" />
        ) : config.hairStyle === 'wave' ? (
          <Path d="M36 48 C34 22, 86 22, 84 48 C76 32, 48 30, 36 48 Z" fill="#334155" />
        ) : config.hairStyle === 'ponytail' ? (
          <>
            <Path d="M38 44 C38 24, 82 24, 82 44 C72 32, 48 32, 38 44 Z" fill="#1E293B" />
            <Ellipse cx={84} cy={46} rx={7} ry={14} fill="#1E293B" />
          </>
        ) : (
          <Path d="M40 40 C40 27, 80 27, 80 40 Z" fill="#1E293B" opacity={0.7} />
        )}

        {/* Headband */}
        {config.accessory === 'headband' ? (
          <Rect x={38} y={36} width={44} height={6} rx={3} fill={config.outfitColor} />
        ) : null}

        {/* Sport shades */}
        {config.accessory === 'glasses' ? (
          <>
            <Rect x={44} y={44} width={14} height={8} rx={3} fill="#0F172A" />
            <Rect x={62} y={44} width={14} height={8} rx={3} fill="#0F172A" />
            <Rect x={58} y={47} width={4} height={2} fill="#0F172A" />
          </>
        ) : (
          <>
            <Circle cx={52} cy={49} r={2.4} fill="#0F172A" />
            <Circle cx={68} cy={49} r={2.4} fill="#0F172A" />
          </>
        )}

        {/* Friendly smile */}
        <Path d="M53 58 Q60 64 67 58" stroke="#0F172A" strokeWidth={2.2} fill="none" strokeLinecap="round" />

        {/* Crown */}
        {config.accessory === 'crown' ? (
          <Path d="M46 28 L49 16 L56 23 L60 14 L64 23 L71 16 L74 28 Z" fill="#FBBF24" />
        ) : null}
      </Svg>
    </View>
  );
};
