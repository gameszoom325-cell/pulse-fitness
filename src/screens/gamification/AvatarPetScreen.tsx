import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { AvatarView } from '../../components/AvatarView';
import { Input } from '../../components/Input';
import { VirtualPetView } from '../../components/VirtualPetView';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import {
  AVATAR_ACCESSORIES,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  PET_ACCESSORIES,
  PET_SPECIES_OPTIONS,
} from '../../data/phase2Catalog';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { AvatarConfig } from '../../types/phase2';

export const AvatarPetScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const { level, avatarConfig, updateAvatar, petState, updatePet } = useSocialGamification();
  const [petNameDraft, setPetNameDraft] = useState(petState.name);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Avatar & Pet</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Avatar Section */}
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            YOUR AVATAR · LEVEL {level}
          </Text>
          <View style={styles.center}>
            <AvatarView config={avatarConfig} level={level} size={132} />
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Skin Tone</Text>
          <View style={styles.swatchRow}>
            {AVATAR_SKIN_TONES.map((tone) => (
              <TouchableOpacity
                key={tone}
                onPress={() => updateAvatar({ skinTone: tone })}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: tone,
                    borderWidth: avatarConfig.skinTone === tone ? 3 : 0,
                    borderColor: colors.text,
                  },
                ]}
              />
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Outfit Color</Text>
          <View style={styles.swatchRow}>
            {AVATAR_OUTFIT_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                onPress={() => updateAvatar({ outfitColor: c })}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: c,
                    borderWidth: avatarConfig.outfitColor === c ? 3 : 0,
                    borderColor: colors.text,
                  },
                ]}
              />
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Hair Style</Text>
          <View style={styles.pills}>
            {(['short', 'buzz', 'wave', 'ponytail'] as AvatarConfig['hairStyle'][]).map((h) => (
              <TouchableOpacity
                key={h}
                onPress={() => updateAvatar({ hairStyle: h })}
                style={[
                  styles.pill,
                  { backgroundColor: avatarConfig.hairStyle === h ? colors.accent : colors.surface },
                ]}
              >
                <Text
                  style={{
                    color: avatarConfig.hairStyle === h ? colors.accentText : colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '600',
                    textTransform: 'capitalize',
                  }}
                >
                  {h}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Accessories</Text>
          <View style={styles.pills}>
            {AVATAR_ACCESSORIES.map((item) => {
              const unlocked = level >= item.unlockLevel;
              const active = avatarConfig.accessory === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  disabled={!unlocked}
                  onPress={() => updateAvatar({ accessory: item.id })}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      opacity: unlocked ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {item.label} {!unlocked ? `(Lv.${item.unlockLevel})` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Virtual Pet Section */}
          <View style={[styles.divider, { borderTopColor: colors.divider }]} />
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            VIRTUAL COMPANION
          </Text>
          <View style={styles.center}>
            <VirtualPetView pet={petState} size={132} />
          </View>

          <Input
            label="Companion Name"
            value={petNameDraft}
            onChangeText={(txt) => {
              setPetNameDraft(txt);
              if (txt.trim()) updatePet({ name: txt.trim() });
            }}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>Species</Text>
          <View style={styles.pills}>
            {PET_SPECIES_OPTIONS.map((sp) => (
              <TouchableOpacity
                key={sp.value}
                onPress={() => updatePet({ species: sp.value })}
                style={[
                  styles.pill,
                  { backgroundColor: petState.species === sp.value ? colors.accent : colors.surface },
                ]}
              >
                <Text
                  style={{
                    color: petState.species === sp.value ? colors.accentText : colors.textSecondary,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {sp.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Pet Accessory</Text>
          <View style={styles.pills}>
            {PET_ACCESSORIES.map((acc) => {
              const unlocked = petState.level >= acc.unlockLevel;
              const active = petState.accessory === acc.id;
              return (
                <TouchableOpacity
                  key={acc.id}
                  disabled={!unlocked}
                  onPress={() => updatePet({ accessory: acc.id })}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      opacity: unlocked ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                    {acc.label} {!unlocked ? `(Lv.${acc.unlockLevel})` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 8, lineHeight: 18 }]}>
            Your companion grows with your real activity and rests gently during recovery days—never guilt or punishment.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  scroll: { paddingHorizontal: SPACING.lg, paddingBottom: 48 },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 10 },
  center: { alignItems: 'center', marginBottom: SPACING.md },
  label: { fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 8 },
  swatchRow: { flexDirection: 'row', gap: 12, marginBottom: 6 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, marginVertical: SPACING.xl },
});
