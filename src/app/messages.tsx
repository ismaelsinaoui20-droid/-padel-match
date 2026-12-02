import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { DuoInviteCard } from '@/components/duo-invite-card';
import { NoTranslate } from '@/components/no-translate';
import { ThemedText } from '@/components/themed-text';
import { UnreadBadge } from '@/components/unread-badge';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type Conversation, type DuoInvite } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatClock, formatDayLabel } from '@/lib/format-date';

/** Heure pour un message du jour, date sinon. */
function formatWhen(iso: string) {
  const day = formatDayLabel(iso);
  return day === "Aujourd'hui" ? formatClock(iso) : day;
}

export default function MessagesScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [invites, setInvites] = useState<DuoInvite[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // Rechargé à chaque retour sur la page, pour que les non-lus soient à jour.
  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      // Les invitations en binôme se chargent à part : un échec ici ne doit pas cacher les conversations.
      api
        .getDuoInvites(token)
        .then((res) => setInvites(res.received))
        .catch(() => {});
      api
        .getConversations(token)
        .then((res) => {
          setConversations(res.conversations);
          setLoadFailed(false);
        })
        .catch(() => setLoadFailed(true))
        .finally(() => setIsLoading(false));
    }, [token])
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="title" style={styles.title}>
              Messages{' '}
              <ThemedText type="serif" style={{ color: theme.primary, fontSize: 44, lineHeight: 46 }}>
                privés
              </ThemedText>
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.subtitle}>
              Toutes tes conversations, même celles reçues de joueurs que tu n'as pas enregistrés.
            </ThemedText>
            {token &&
              invites.map((invite) => (
                <DuoInviteCard
                  key={invite.id}
                  invite={invite}
                  token={token}
                  onAccepted={() => {
                    setInvites((list) => list.filter((i) => i.id !== invite.id));
                    router.replace('/matching');
                  }}
                  onDeclined={() => setInvites((list) => list.filter((i) => i.id !== invite.id))}
                />
              ))}
          </View>
        }
        ListEmptyComponent={
          invites.length > 0 ? null : (
          <View style={styles.empty}>
            <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
              {loadFailed
                ? 'Impossible de charger tes messages pour le moment.'
                : "Aucune conversation pour le moment. Touche l'icône d'un joueur dans un groupe pour lui écrire."}
            </ThemedText>
          </View>
          )
        }
        renderItem={({ item }) => {
          const unread = item.unreadCount > 0;
          return (
            <Pressable
              onPress={() =>
                router.push({ pathname: '/dm/[userId]', params: { userId: item.userId, name: item.name } })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                unread && styles.rowUnread,
                pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
              ]}
            >
              <Avatar id={item.userId} name={item.name} size={46} />
              <View style={styles.rowBody}>
                <View style={styles.rowLine}>
                  <ThemedText numberOfLines={1} style={styles.name}>
                    <NoTranslate>{item.name}</NoTranslate>
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={[styles.when, unread && { color: theme.primary }]}>
                    {formatWhen(item.lastMessageAt)}
                  </ThemedText>
                </View>
                <View style={styles.rowLine}>
                  <ThemedText
                    numberOfLines={1}
                    themeColor={unread ? 'text' : 'textSecondary'}
                    style={[styles.preview, unread && { fontWeight: '600' }]}
                  >
                    {item.fromMe ? 'Toi : ' : ''}
                    {item.lastMessage}
                  </ThemedText>
                  <UnreadBadge count={item.unreadCount} />
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { gap: 10, marginTop: 8, marginBottom: 12, paddingHorizontal: 4 },
  title: { fontSize: 40, lineHeight: 46 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  rowUnread: { borderColor: 'rgba(255,138,61,0.45)', backgroundColor: 'rgba(255,138,61,0.08)' },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  name: { flex: 1, fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.4 },
  when: { fontSize: 12 },
  preview: { flex: 1, fontSize: 14, lineHeight: 20 },
});
