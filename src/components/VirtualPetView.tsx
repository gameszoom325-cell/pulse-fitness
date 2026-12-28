import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { PET_SPECIES_OPTIONS } from '../data/phase2Catalog';
import { useTheme } from '../theme/ThemeContext';
import type { VirtualPetState } from '../types/phase2';

interface VirtualPetViewProps {
  pet: VirtualPetState;
  size?: number;
}

export const VirtualPetView: React.FC<VirtualPetViewProps> = ({ pet, size = 120 }) => {
  const { colors } = useTheme();
  const speciesColor =
    PET_SPECIES_OPTIONS.find((s) => s.value === pet.species)?.color ?? '#F97316';
  const isSleeping = pet.mood === 'sleeping';

  const moodLabel =
    pet.mood === 'energized'
      ? 'Energized & glowing'
      : pet.mood === 'happy'
        ? 'Happy with your movement'
        : pet.mood === 'sleeping'
          ? 'Sleeping peacefully'
          : 'Resting & recharging';

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        {pet.accessory === 'stars' ? (
          <>
            <Circle cx={22} cy={30} r={3} fill="#FBBF24" />
            <Circle cx={98} cy={26} r={2.5} fill="#38BDF8" />
            <Circle cx={94} cy={88} r={3} fill="#A78BFA" />
          </>
        ) : null}

        {/* Ears */}
        {pet.species === 'fox' || pet.species === 'cat' ? (
          <>
            <Path d="M34 46 L42 18 L56 40 Z" fill={speciesColor} />
            <Path d="M86 46 L78 18 L64 40 Z" fill={speciesColor} />
          </>
        ) : (
          <>
            <Circle cx={38} cy={34} r={11} fill={speciesColor} />
            <Circle cx={82} cy={34} r={11} fill={speciesColor} />
          </>
        )}

        {/* Body */}
        <Ellipse cx={60} cy={84} rx={26} ry={22} fill={speciesColor} opacity={0.9} />
        {/* Head */}
        <Circle cx={60} cy={54} r={25} fill={speciesColor} />
        {/* Cheeks/muzzle */}
        <Ellipse cx={60} cy={62} rx={14} ry={9} fill="#FFF7ED" opacity={0.92} />

        {/* Collar or Bandana */}
        {pet.accessory === 'bandana' ? (
          <Path d="M38 74 Q60 86 82 74 L60 94 Z" fill="#10B981" />
        ) : pet.accessory === 'collar' ? (
          <Path d="M40 76 Q60 84 80 76" stroke="#38BDF8" strokeWidth={5} fill="none" strokeLinecap="round" />
        ) : null}

        {/* Eyes */}
        {isSleeping ? (
          <>
            <Path d="M46 50 Q51 54 56 50" stroke="#0F172A" strokeWidth={2.5} fill="none" strokeLinecap="round" />
            <Path d="M64 50 Q69 54 74 50" stroke="#0F172A" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Circle cx={50} cy={50} r={3.2} fill="#0F172A" />
            <Circle cx={70} cy={50} r={3.2} fill="#0F172A" />
          </>
        )}

        {/* Nose */}
        <Circle cx={60} cy={59} r={2.8} fill="#0F172A" />
      </Svg>

      <Text style={[styles.name, { color: colors.text }]}>
        {pet.name} · Lv. {pet.level}
      </Text>
      <Text style={[styles.mood, { color: colors.textMuted }]}>{moodLabel}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  mood: { fontSize: 12, marginTop: 2 },
});
