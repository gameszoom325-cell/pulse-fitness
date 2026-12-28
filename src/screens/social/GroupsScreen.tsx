import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackground } from '../../components/AppBackground';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Input } from '../../components/Input';
import { useSocialGamification } from '../../context/SocialGamificationContext';
import { SPACING, TYPOGRAPHY } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { MAX_GROUP_MEMBERS } from '../../utils/gamification';

export const GroupsScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const {
    groups,
    createGroup,
    joinGroupByCode,
    leaveGroup,
    updateGroupInfo,
    createGroupChallenge,
    postGroupMessage,
  } = useSocialGamification();

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [feedDraft, setFeedDraft] = useState<Record<string, string>>({});

  const pickGroupPicture = async (groupId: string) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await updateGroupInfo(groupId, { avatarUrl: res.assets[0].uri });
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[TYPOGRAPHY.subtitle, { color: colors.text }]}>Squad Groups</Text>
          <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>
            MAX {MAX_GROUP_MEMBERS}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>CREATE PRIVATE GROUP</Text>
          <Input placeholder="Group name (e.g. Dawn Runners)" value={newName} onChangeText={setNewName} />
          <Input placeholder="Description (optional)" value={newDesc} onChangeText={setNewDesc} />
          <Button
            title="Create Group"
            onPress={async () => {
              const res = await createGroup(newName, newDesc);
              if (!res.ok) Alert.alert('Error', res.error ?? 'Could not create group.');
              else {
                setNewName('');
                setNewDesc('');
              }
            }}
            style={{ marginBottom: SPACING.lg }}
          />

          <Text style={[styles.groupTitle, { color: colors.textMuted }]}>JOIN WITH INVITE CODE</Text>
          <View style={styles.joinRow}>
            <View style={{ flex: 1 }}>
              <Input
                placeholder="6-character code"
                value={joinCode}
                onChangeText={setJoinCode}
                autoCapitalize="characters"
              />
            </View>
            <Button
              title="Join"
              variant="secondary"
              onPress={async () => {
                const res = await joinGroupByCode(joinCode);
                if (!res.ok) Alert.alert('Could Not Join', res.error ?? 'Invalid code.');
                else setJoinCode('');
              }}
              style={styles.joinBtn}
            />
          </View>

          <Text style={[styles.groupTitle, { color: colors.textMuted, marginTop: SPACING.lg }]}>
            YOUR GROUPS ({groups.length})
          </Text>
          {groups.length === 0 ? (
            <EmptyState
              icon="shield-outline"
              title="No squad groups yet"
              description={`Create a private group or join with an invite code. Groups hold up to ${MAX_GROUP_MEMBERS} members including the creator.`}
            />
          ) : (
            groups.map((g) => (
              <View key={g.id} style={[styles.card, { backgroundColor: colors.surface }]}>
                <View style={styles.cardHeader}>
                  <TouchableOpacity onPress={() => pickGroupPicture(g.id)} style={[styles.avatar, { backgroundColor: colors.surfaceElevated }]}>
                    {g.avatarUrl ? (
                      <Image source={{ uri: g.avatarUrl }} style={styles.avatarImg} />
                    ) : (
                      <Ionicons name="people" size={20} color={colors.accent} />
                    )}
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text }]}>{g.name}</Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      Code: {g.inviteCode} · {g.members.length}/{MAX_GROUP_MEMBERS} members
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert('Leave Group', `Leave "${g.name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Leave', style: 'destructive', onPress: () => leaveGroup(g.id) },
                      ])
                    }
                  >
                    <Ionicons name="exit-outline" size={20} color={colors.danger} />
                  </TouchableOpacity>
                </View>

                <View style={styles.challengeRow}>
                  <Button
                    title="+ Step Challenge"
                    variant="secondary"
                    onPress={() => createGroupChallenge(g.id, 'Weekly 50K Steps', 'steps', 50000)}
                    style={styles.miniBtn}
                  />
                  <Button
                    title="+ 20km Run"
                    variant="secondary"
                    onPress={() => createGroupChallenge(g.id, 'Weekly 20km Team Run', 'distance_km', 20)}
                    style={styles.miniBtn}
                  />
                </View>

                {g.challenges.map((ch) => (
                  <View key={ch.id} style={[styles.challengeItem, { borderTopColor: colors.divider }]}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                      {ch.title}
                    </Text>
                    <Text style={{ color: colors.accent, fontSize: 12 }}>
                      {ch.currentValue} / {ch.targetValue}
                    </Text>
                  </View>
                ))}

                <View style={styles.feedInputRow}>
                  <View style={{ flex: 1 }}>
                    <Input
                      placeholder="Share an update with your squad..."
                      value={feedDraft[g.id] ?? ''}
                      onChangeText={(txt) => setFeedDraft((prev) => ({ ...prev, [g.id]: txt }))}
                    />
                  </View>
                  <Button
                    title="Post"
                    onPress={async () => {
                      await postGroupMessage(g.id, feedDraft[g.id] ?? '');
                      setFeedDraft((prev) => ({ ...prev, [g.id]: '' }));
                    }}
                    style={styles.joinBtn}
                  />
                </View>

                {g.feed.slice(0, 3).map((item) => (
                  <Text key={item.id} style={[styles.feedLine, { color: colors.textSecondary }]}>
                    <Text style={{ fontWeight: '700', color: colors.text }}>{item.displayName}: </Text>
                    {item.message}
                  </Text>
                ))}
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
  groupTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  joinRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  joinBtn: { height: 48, minHeight: 48, paddingHorizontal: 18 },
  card: { borderRadius: 20, padding: 16, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 44, height: 44, borderRadius: 22 },
  name: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  challengeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  miniBtn: { flex: 1, minHeight: 38, paddingHorizontal: 10 },
  challengeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  feedInputRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 10 },
  feedLine: { fontSize: 13, marginTop: 6, lineHeight: 18 },
});
