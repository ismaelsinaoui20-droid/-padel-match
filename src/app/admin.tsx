import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PageHeader } from '@/components/page-header';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type Counts = { booked: number | null; groups: number | null; players: number | null; pending: number | null; banned: number | null };

function Tile({
  label,
  value,
  hint,
  tone = 'default',
  wide = false,
  onPress,
}: {
  label: string;
  value: number | null;
  hint: string;
  tone?: 'default' | 'danger';
  wide?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const danger = tone === 'danger';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.tile,
        wide && styles.tileWide,
        danger && styles.tileDanger,
        pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
      ]}
    >
      <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
        {label}
      </ThemedText>
      <ThemedText style={[styles.tileValue, danger && { color: theme.danger }]}>{value ?? '–'}</ThemedText>
      <ThemedText type="small" style={{ color: danger ? theme.danger : theme.primary, fontSize: 13 }}>
        {hint} →
      </ThemedText>
    </Pressable>
  );
}

export default function AdminScreen() {
  const { token, signOut } = useAuth();
  const [counts, setCounts] = useState<Counts>({ booked: null, groups: null, players: null, pending: null, banned: null });

  // Rechargé à chaque retour sur la page, pour que les chiffres soient à jour.
  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      Promise.allSettled([
        api.getAdminGroups(token),
        api.getAdminPlayers(token),
        api.getAdminReports(token),
        api.getBannedPlayers(token),
        api.getAdminHistory(token),
      ]).then(([groups, players, reports, banned, history]) => {
        setCounts({
          booked: history.status === 'fulfilled' ? history.value.matches.filter((m) => m.courtBooked).length : null,
          groups: groups.status === 'fulfilled' ? groups.value.groups.length : null,
          players: players.status === 'fulfilled' ? players.value.players.length : null,
          pending:
            reports.status === 'fulfilled' ? reports.value.reports.filter((r) => !r.reportedUser.isBanned).length : null,
          banned: banned.status === 'fulfilled' ? banned.value.players.length : null,
        });
      });
    }, [token])
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <PageHeader
        eyebrow="Espace administration"
        title="Tableau de"
        accent="bord"
        subtitle="Tout ce qui se passe sur Padel Match, en un coup d'œil."
      />

      <View style={styles.grid}>
        <Tile
          label="Terrains réservés grâce à l'app"
          value={counts.booked}
          hint="Voir le bilan"
          wide
          onPress={() => router.push('/admin-history')}
        />
        <Tile label="Groupes" value={counts.groups} hint="Voir les groupes" onPress={() => router.push('/admin-groups')} />
        <Tile label="Joueurs" value={counts.players} hint="Voir les joueurs" onPress={() => router.push('/admin-players')} />
        <Tile
          label="Signalements à traiter"
          value={counts.pending}
          hint="Traiter"
          tone={counts.pending ? 'danger' : 'default'}
          onPress={() => router.push('/admin-reports')}
        />
        <Tile label="Joueurs bannis" value={counts.banned} hint="Voir la liste" onPress={() => router.push('/admin-banned')} />
      </View>

      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
        style={styles.logout}
      >
        <ThemedText type="link" themeColor="danger">
          Se déconnecter
        </ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: 140,
    gap: 6,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  tileWide: { flexBasis: '100%' },
  tileDanger: { borderColor: 'rgba(255,92,122,0.5)', backgroundColor: 'rgba(255,92,122,0.08)' },
  tileValue: { fontSize: 48, lineHeight: 52, fontWeight: '500', letterSpacing: -2 },
  logout: { alignSelf: 'center', marginTop: 24, padding: 8 },
});
