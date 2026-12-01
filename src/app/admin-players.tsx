import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { NoTranslate } from '@/components/no-translate';
import { PageHeader } from '@/components/page-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function AdminPlayersScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [players, setPlayers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState('');

  const refresh = useCallback(async () => {
    if (!token) return;
    const res = await api.getAdminPlayers(token);
    setPlayers(res.players);
    setIsLoading(false);
  }, [token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [refresh]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q));
  }, [players, query]);

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  return (
    <FlatList
      data={shown}
      keyExtractor={(p) => p.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          <PageHeader
            eyebrow="Administration"
            title="Tous les"
            accent="joueurs"
            subtitle={`${players.length} joueur${players.length > 1 ? 's' : ''} inscrit${players.length > 1 ? 's' : ''}.`}
          />
          <TextField
            placeholder="Rechercher par nom ou email..."
            autoCapitalize="none"
            value={query}
            onChangeText={setQuery}
            style={styles.search}
          />
        </>
      }
      ListEmptyComponent={
        <EmptyState emoji="👥" text={query ? 'Aucun joueur ne correspond à cette recherche.' : 'Aucun joueur inscrit pour le moment.'} />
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
            {(p.level || p.region) && (
              <View style={styles.tags}>
                {p.level && <Badge label={p.level} tone="primary" />}
                {p.region && <Badge label={p.region} />}
              </View>
            )}
          </View>
          <Pressable
            onPress={() => router.push({ pathname: '/dm/[userId]', params: { userId: p.id, name: p.name } })}
            accessibilityRole="button"
            accessibilityLabel={`Écrire à ${p.name}`}
            style={({ pressed }) => [styles.write, pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] }]}
          >
            <ThemedText type="smallBold" style={{ fontSize: 13 }}>
              Écrire
            </ThemedText>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  search: { marginBottom: 6, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 18 },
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
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.4 },
  email: { fontSize: 13, lineHeight: 18 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  write: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
});
