import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { NoTranslate } from '@/components/no-translate';
import { PageHeader } from '@/components/page-header';
import { PasswordInput } from '@/components/password-input';
import { PrimaryButton } from '@/components/primary-button';
import { fieldStyle } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type MatchGroup } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatMatchDate } from '@/lib/format-date';
import { isMatchPast } from '@/lib/is-past';

function AddPlayerModal({
  token,
  groupId,
  onClose,
  onAdded,
}: {
  token: string;
  groupId: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const theme = useTheme();
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    if (mode === 'register' && (!name || !email || !password)) {
      setError('Nom, email et mot de passe sont requis.');
      return;
    }
    if (mode === 'login' && (!email || !password)) {
      setError('Email et mot de passe sont requis.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data =
        mode === 'register'
          ? { mode: 'register' as const, name, email, password }
          : { mode: 'login' as const, email, password };
      const res = await api.addPlayerToGroup(token, groupId, data);
      setFeedback(`${res.player.name} a été ajouté au groupe`);
      onAdded();
      setTimeout(onClose, 900);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible d’ajouter ce joueur');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <ThemedText type="eyebrow" style={{ color: theme.primary }}>
            Administration
          </ThemedText>
          <ThemedText style={styles.modalTitle}>Ajouter un joueur</ThemedText>

          {feedback ? (
            <ThemedText style={styles.feedback}>{feedback}</ThemedText>
          ) : (
            <>
              <View style={styles.segment}>
                {(
                  [
                    ['register', 'Nouveau joueur'],
                    ['login', 'Compte existant'],
                  ] as const
                ).map(([key, label]) => {
                  const on = mode === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setMode(key)}
                      style={[styles.segmentItem, on && { backgroundColor: theme.primary }]}
                    >
                      <ThemedText type="smallBold" style={{ color: on ? theme.textOnPrimary : theme.textSecondary, fontSize: 13 }}>
                        {label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {mode === 'register' && (
                <TextInput
                  style={[fieldStyle, { color: theme.text }]}
                  placeholder="Nom et prénom"
                  placeholderTextColor={theme.textSecondary}
                  value={name}
                  onChangeText={setName}
                />
              )}
              <TextInput
                style={[fieldStyle, { color: theme.text }]}
                placeholder="Email"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <PasswordInput placeholder="Mot de passe" value={password} onChangeText={setPassword} />

              {error && (
                <ThemedText themeColor="danger" type="small">
                  {error}
                </ThemedText>
              )}

              <PrimaryButton
                label={isSubmitting ? 'Ajout...' : 'Ajouter au groupe'}
                onPress={handleSubmit}
                disabled={isSubmitting}
              />
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AdminGroupCard({ group, token, onRefresh }: { group: MatchGroup; token: string; onRefresh: () => void }) {
  const theme = useTheme();
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const filled = group.members.length;
  const isFull = filled >= 4;
  const cancelled = group.status === 'CANCELLED';
  const confirmed = group.status === 'CONFIRMED';
  const done = confirmed && isMatchPast(group.date, group.confirmedTime);

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <ThemedText type="eyebrow" style={{ color: theme.primary }}>
            {group.level} · {group.region}
          </ThemedText>
          <ThemedText style={styles.date}>{formatMatchDate(group.date, group.confirmedTime ?? group.time)}</ThemedText>
        </View>
        <View style={styles.badges}>
          {cancelled ? (
            <Badge label="Partie annulée" tone="danger" />
          ) : done ? (
            <Badge label="Terminé" />
          ) : confirmed ? (
            <Badge label="Complet" tone="primary" />
          ) : isFull ? (
            <Badge label="Complet" tone="accent" />
          ) : (
            <Badge label="Ouvert" />
          )}
          {confirmed && group.courtBooked && <Badge label="Terrain réservé" tone="primary" />}
          {group.isDuo && <Badge label="Binôme" />}
        </View>
      </View>

      <View style={styles.slots}>
        <View style={styles.track}>
          <View
            style={[
              styles.fill,
              { width: `${Math.min(100, (filled / 4) * 100)}%`, backgroundColor: filled === 3 ? theme.accent : theme.primary },
            ]}
          />
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12 }}>
          {filled}/4 joueurs
        </ThemedText>
      </View>

      <View style={styles.members}>
        {group.members.map((m) => (
          <View key={m.id} style={styles.member}>
            <Avatar id={m.userId} name={m.user.name} size={26} />
            <ThemedText numberOfLines={1} style={styles.memberName}>
              <NoTranslate>{m.user.name}</NoTranslate>
            </ThemedText>
          </View>
        ))}
        {filled === 0 && (
          <ThemedText themeColor="textSecondary" style={{ fontSize: 14 }}>
            Aucun joueur pour l'instant.
          </ThemedText>
        )}
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          label={cancelled ? 'Partie annulée' : isFull ? 'Groupe complet' : 'Ajouter un joueur'}
          variant="outline"
          onPress={() => setShowAddPlayer(true)}
          disabled={isFull || cancelled}
          style={styles.action}
        />
        <PrimaryButton label="Voir le chat" onPress={() => router.push(`/chat/${group.id}`)} style={styles.action} />
      </View>

      {showAddPlayer && !isFull && (
        <AddPlayerModal
          token={token}
          groupId={group.id}
          onClose={() => setShowAddPlayer(false)}
          onAdded={onRefresh}
        />
      )}
    </View>
  );
}

export default function AdminGroupsScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [groups, setGroups] = useState<MatchGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!token) return;
    const res = await api.getAdminGroups(token);
    setGroups([...res.groups].sort((a, b) => `${a.date} ${a.time ?? ''}`.localeCompare(`${b.date} ${b.time ?? ''}`)));
    setIsLoading(false);
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [refresh]);

  if (isLoading || !token) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  return (
    <FlatList
      data={groups}
      keyExtractor={(g) => g.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <PageHeader
          eyebrow="Administration"
          title="Tous les"
          accent="groupes"
          subtitle={`${groups.length} groupe${groups.length > 1 ? 's' : ''}, du plus proche au plus lointain.`}
        />
      }
      ListEmptyComponent={<EmptyState emoji="🎾" text="Aucun groupe pour le moment." />}
      renderItem={({ item }) => <AdminGroupCard group={item} token={token} onRefresh={refresh} />}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 10, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: {
    gap: 14,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  date: { fontSize: 26, lineHeight: 30, fontWeight: '500', letterSpacing: -1 },
  badges: { alignItems: 'flex-end', gap: 6 },
  slots: { gap: 6 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  members: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  memberName: { fontSize: 14, lineHeight: 18, flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, flexBasis: 150, paddingHorizontal: 12 },

  overlay: { flex: 1, backgroundColor: 'rgba(3,8,20,0.7)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    gap: 12,
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  modalTitle: { fontSize: 24, lineHeight: 28, fontWeight: '500', letterSpacing: -0.8, marginBottom: 4 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)' },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 999 },
  feedback: { textAlign: 'center', fontSize: 15, paddingVertical: 12 },
});
