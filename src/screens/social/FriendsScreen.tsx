import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import type { PublicUserSummary } from '../../types/phase2';

export const FriendsScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const {
    friendships,
    searchUsers,
    sendFriendRequest,
    respondFriendRequest,
    removeFriend,
    buddyStreaks,
    startBuddyStreak,
    checkInBuddyStreak,
  } = useSocialGamification();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PublicUserSummary[]>([]);
  const [searching, setSearching] = useState(false);

  const accepted = friendships.filter((f) => f.status === 'accepted');
  const pending = friendships.filter((f) => f.status === 'pending');

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      const found = await searchUsers(query);
      setResults(found);
      if (found.length === 0) {
        Alert.alert(
          'No Matching Users',
          'Connect Supabase (.env) to search worldwide opt-in profiles. Private health info is never exposed.'
        );
      }
    } finally {
      setSearching(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Friends & Buddy Streaks</Text>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder="Search display name..."
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={handleSearch}
              />
            </View>
            <Button
              title="Find"
              variant="secondary"
              loading={searching}
              onPress={handleSearch}
              style={styles.findBtn}
            />
          </View>

          {results.map((u) => (
            <View key={u.userId} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]}>{u.displayName}</Text>
                <Text style={[styles.meta, { color: colors.textMuted }]}>
                  Lv. {u.level} · {u.leagueTier.toUpperCase()} · {u.countryCode}
                </Text>
              </View>
              <Button
                title="Add"
                onPress={async () => {
                  const res = await sendFriendRequest(u);
                  if (!res.ok) Alert.alert('Notice', res.error ?? 'Could not send request.');
                  else Alert.alert('Sent', `Friend request sent to ${u.displayName}.`);
                }}
                style={{ minHeight: 38, paddingHorizontal: 16 }}
              />
            </View>
          ))}

          {pending.length > 0 ? (
            <>
              <Text style={[styles.groupTitle, { color: colors.textMuted }]}>PENDING REQUESTS</Text>
              {pending.map((f) => (
                <View key={f.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{f.friend.displayName}</Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {f.direction === 'incoming' ? 'Incoming request' : 'Sent'}
                    </Text>
                  </View>
                  {f.direction === 'incoming' ? (
                    <View style={styles.dual}>
                      <TouchableOpacity onPress={() => respondFriendRequest(f.id, true)} style={styles.iconBtn}>
                        <Ionicons name="checkmark-circle" size={26} color={colors.accent} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => respondFriendRequest(f.id, false)} style={styles.iconBtn}>
                        <Ionicons name="close-circle" size={26} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              ))}
            </>
          ) : null}

          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            BUDDY STREAKS ({buddyStreaks.length})
          </Text>
          {buddyStreaks.length === 0 ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginBottom: SPACING.lg }]}>
              Add a friend to start a shared, rest-day friendly activity streak.
            </Text>
          ) : (
            buddyStreaks.map((bs) => (
              <View key={bs.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>
                    {bs.friendName} · {bs.streakDays}d
                  </Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {bs.goalLabel} ({bs.dailyTargetSteps.toLocaleString()} steps) · Rest days safe
                  </Text>
                </View>
                <Button
                  title={bs.myCheckedInToday ? 'Checked In' : 'Check In'}
                  variant={bs.myCheckedInToday ? 'secondary' : 'primary'}
                  disabled={bs.myCheckedInToday}
                  onPress={() => checkInBuddyStreak(bs.id)}
                  style={{ minHeight: 38, paddingHorizontal: 14 }}
                />
              </View>
            ))
          )}

          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>
            FRIENDS ({accepted.length})
          </Text>
          {accepted.length === 0 ? (
            <EmptyState
              icon="people-outline"
              title="No friends yet"
              description="Search for friends by display name to compare stats and start buddy streaks."
            />
          ) : (
            accepted.map((f) => (
              <View key={f.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{f.friend.displayName}</Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    Lv. {f.friend.level} · {f.friend.totalXp} XP
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => startBuddyStreak(f.friend, 'Daily movement together', 6000)}
                  style={styles.iconBtn}
                >
                  <Ionicons name="flame-outline" size={22} color="#F97316" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => removeFriend(f.id)} style={styles.iconBtn}>
                  <Ionicons name="person-remove-outline" size={20} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ))
          )}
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
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
  findBtn: { height: 48, minHeight: 48, paddingHorizontal: 18 },
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginTop: SPACING.lg, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
  dual: { flexDirection: 'row', gap: 6 },
  iconBtn: { padding: 6 },
});
