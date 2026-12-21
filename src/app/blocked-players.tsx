import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet } from 'react-native';

import { Card } from '@/components/card';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function BlockedPlayersScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [players, setPlayers] = useState<Pick<User, 'id' | 'name' | 'level'>[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .getBlockedPlayers(token)
      .then((res) => setPlayers(res.players))
      .catch(() => setError('Impossible de charger la liste pour le moment.'))
      .finally(() => setIsLoading(false));
  }, [token]);

  async function unblock(id: string) {
    if (!token) return;
    setError(null);
    try {
      await api.unblockPlayer(token, id);
      setPlayers((list) => list.filter((p) => p.id !== id));
    } catch {
      setError('Impossible de débloquer ce joueur pour le moment.');
    }
  }

  if (isLoading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={players}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <ThemedView style={styles.header}>
            <ThemedText type="title" style={styles.title}>
              Joueurs bloqués
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.subtitle}>
              Vous ne pouvez plus vous écrire en privé ni être mis dans un nouveau groupe ensemble.
            </ThemedText>
            {error && (
              <ThemedText themeColor="danger" type="small">
                {error}
              </ThemedText>
            )}
          </ThemedView>
        }
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {error ? '' : "Tu n'as bloqué personne."}
          </ThemedText>
        }
        renderItem={({ item }) => (
          <Card style={styles.playerCard}>
            <ThemedView style={styles.playerRow}>
              <ThemedView>
                <ThemedText type="smallBold"><NoTranslate>{item.name}</NoTranslate></ThemedText>
                {item.level && (
                  <ThemedText themeColor="textSecondary" style={styles.level}>
                    Niveau {item.level}
                  </ThemedText>
                )}
              </ThemedView>
              <PrimaryButton
                label="Débloquer"
                variant="outline"
                onPress={() => unblock(item.id)}
                style={styles.chatButton}
              />
            </ThemedView>
          </Card>
        )}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: {
    padding: Spacing.four,
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { gap: Spacing.one, marginBottom: Spacing.two },
  title: { fontSize: 26, lineHeight: 32 },
  subtitle: { fontSize: 14 },
  empty: { textAlign: 'center', marginTop: Spacing.five },
  playerCard: { gap: Spacing.half },
  playerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chatButton: { paddingHorizontal: Spacing.three },
  level: { fontSize: 13 },
});
