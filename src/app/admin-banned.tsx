import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { NoTranslate } from '@/components/no-translate';
import { PageHeader } from '@/components/page-header';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function AdminBannedScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [players, setPlayers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      api
        .getBannedPlayers(token)
        .then((res) => {
          setPlayers(res.players);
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
    <FlatList
      data={players}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <PageHeader
          eyebrow="Administration"
          title="Joueurs"
          accent="bannis"
          subtitle={`${players.length} joueur${players.length > 1 ? 's' : ''} banni${players.length > 1 ? 's' : ''}.`}
        />
      }
      ListEmptyComponent={
        loadFailed ? (
          <EmptyState emoji="⚠️" text="Impossible de charger la liste pour le moment." />
        ) : (
          <EmptyState emoji="✅" text="Aucun joueur banni pour l'instant." />
        )
      }
      renderItem={({ item: p }) => (
        <View style={styles.row}>
          <Avatar id={p.id} name={p.name} size={46} />
          <View style={styles.body}>
            <ThemedText numberOfLines={1} style={styles.name}>
              <NoTranslate>{p.name}</NoTranslate>
            </ThemedText>
            <ThemedText numberOfLines={1} themeColor="textSecondary" style={styles.email}>
              {p.email}
            </ThemedText>
            {(p.region || p.level) && (
              <ThemedText themeColor="textSecondary" style={styles.detail}>
                {p.region}
                {p.region && p.level ? ' · ' : ''}
                {p.level}
              </ThemedText>
            )}
            {p.banReason ? (
              <ThemedText themeColor="textSecondary" style={styles.detail}>
                Motif : {p.banReason}
              </ThemedText>
            ) : null}
          </View>
          <Badge label="Banni" tone="danger" />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,92,122,0.3)',
    backgroundColor: Glass.card,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.4 },
  email: { fontSize: 13, lineHeight: 18 },
  detail: { fontSize: 13, lineHeight: 18 },
});
