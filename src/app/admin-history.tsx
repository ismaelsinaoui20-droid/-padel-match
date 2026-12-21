import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, SectionList, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { NoTranslate } from '@/components/no-translate';
import { PageHeader } from '@/components/page-header';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type MatchHistory } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateLabel } from '@/lib/format-date';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const countBooked = (matches: MatchHistory[]) => matches.filter((m) => m.courtBooked).length;
/** 4 joueurs réunis : le groupe a été complet, même si un joueur a été retiré depuis. */
const isComplete = (m: MatchHistory) => m.status !== 'OPEN';

/** « 2026-12-20 » → « Décembre 2026 » */
function monthLabel(date: string) {
  const [year, month] = date.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** Les groupes arrivent déjà triés du plus récent au plus ancien. */
function groupByMonth(matches: MatchHistory[]) {
  const sections: { title: string; data: MatchHistory[] }[] = [];
  for (const match of matches) {
    const title = monthLabel(match.date);
    const last = sections[sections.length - 1];
    if (last?.title === title) last.data.push(match);
    else sections.push({ title, data: [match] });
  }
  return sections;
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, highlight && { borderColor: theme.primary }]}>
      <ThemedText style={[styles.statValue, highlight && { color: theme.primary }]}>{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.statLabel}>
        {label}
      </ThemedText>
    </View>
  );
}

function MatchRow({ match }: { match: MatchHistory }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <ThemedText style={styles.date}>
          {formatDateLabel(match.date)}
          {match.confirmedTime ? ` à ${match.confirmedTime}` : ''}
        </ThemedText>
        {match.courtBooked ? (
          <Badge label="Terrain réservé" tone="primary" />
        ) : isComplete(match) ? (
          <Badge label="Complet, pas réservé" tone="accent" />
        ) : (
          <Badge label={`Incomplet ${match.playerNames.length}/4`} />
        )}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {match.level} · {match.region}
        {match.isDuo ? ' · Binôme' : ''}
        {match.playerNames.length > 0 && (
          <>
            {' · '}
            <NoTranslate>{match.playerNames.join(', ')}</NoTranslate>
          </>
        )}
      </ThemedText>
    </View>
  );
}

export default function AdminHistoryScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [matches, setMatches] = useState<MatchHistory[] | null>(null);
  const [failed, setFailed] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      setFailed(false);
      api
        .getAdminHistory(token)
        .then((res) => setMatches(res.matches))
        .catch(() => setFailed(true));
    }, [token])
  );

  const sections = useMemo(() => groupByMonth(matches ?? []), [matches]);

  if (!matches && !failed) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(m) => m.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          <PageHeader
            eyebrow="Administration"
            title="Bilan des"
            accent="matchs"
            subtitle="Tous les groupes créés avec l'app depuis le début, mois par mois."
          />
          {matches && (
            <View style={styles.stats}>
              <Stat label="Terrains réservés" value={countBooked(matches)} highlight />
              <Stat label="Groupes complets" value={matches.filter(isComplete).length} />
              <Stat label="Groupes créés" value={matches.length} />
            </View>
          )}
          <ThemedText type="small" themeColor="textSecondary">
            « Terrain réservé » : les joueurs du groupe ont tous confirmé la réservation dans le chat.
          </ThemedText>
        </View>
      }
      ListEmptyComponent={
        <EmptyState text={failed ? 'Impossible de charger le bilan. Reviens dans un instant.' : 'Aucun groupe pour le moment.'} />
      }
      renderSectionHeader={({ section }) => (
        <View style={styles.month}>
          <ThemedText style={styles.monthTitle}>{section.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {plural(countBooked(section.data), 'terrain réservé', 'terrains réservés')} sur{' '}
            {plural(section.data.length, 'groupe', 'groupes')}
          </ThemedText>
        </View>
      )}
      renderItem={({ item }) => <MatchRow match={item} />}
    />
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  statValue: { fontSize: 36, lineHeight: 42, fontWeight: '500', letterSpacing: -1 },
  statLabel: { fontSize: 13, lineHeight: 17 },
  month: { marginTop: 18, marginBottom: 2 },
  monthTitle: { fontSize: 22, lineHeight: 28, fontWeight: '500', letterSpacing: -0.6 },
  row: { gap: 6, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: Glass.line, backgroundColor: Glass.card },
  rowTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  date: { fontSize: 18, lineHeight: 24, fontWeight: '500' },
});
