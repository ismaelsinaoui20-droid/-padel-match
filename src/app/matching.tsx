import { Link, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { InviteButton } from '@/components/invite-button';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { UnreadBadge } from '@/components/unread-badge';
import { api, type DuoInvite, type MatchGroup } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateLabel, formatMatchDate } from '@/lib/format-date';
import { isExpiredGroup, isMatchPast, isNightTime } from '@/lib/is-past';

/** Bulle de discussion dessinée (à la place de l’emoji). */
function ChatIcon({ color }: { color: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3.5 20.5l1.4-4.6A8.5 8.5 0 1 1 21 11.5Z" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function GroupCard({ group }: { group: MatchGroup }) {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(group.status === 'FULL' ? 0 : 1)).current;
  const isFull = group.status === 'FULL';

  useEffect(() => {
    if (isFull) {
      Animated.timing(opacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }
  }, [isFull, opacity]);

  const filled = group.members.length;
  const slots = Array.from({ length: 4 }, (_, i) => i < filled);
  const isDone = group.status === 'CONFIRMED' && isMatchPast(group.date, group.confirmedTime);

  return (
    <Card style={styles.card}>
      <ThemedView style={styles.cardHeader}>
        <ThemedView style={styles.cardHeaderRow}>
          <ThemedText type="subtitle" style={styles.dayName}>
            {formatMatchDate(group.date, group.confirmedTime ?? group.time)}
          </ThemedText>
          {isDone && (
            <ThemedView style={[styles.doneBadge, { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText type="smallBold" themeColor="textSecondary">
                Terminé
              </ThemedText>
            </ThemedView>
          )}
        </ThemedView>
        <ThemedView style={styles.levelRow}>
          <ThemedText themeColor="textSecondary" style={styles.level}>
            Niveau {group.level} · {group.region}
          </ThemedText>
          {/* Seulement pour un binôme : un groupe de joueurs seuls n'affiche rien de plus. */}
          {group.isDuo && <Badge label="Binôme" tone="primary" />}
        </ThemedView>
      </ThemedView>

      <ThemedView style={styles.slotRow}>
        {slots.map((isFilled, i) => (
          <ThemedView
            key={i}
            style={[
              styles.slot,
              { borderColor: theme.border },
              isFilled && { backgroundColor: theme.primary, borderColor: theme.primary, borderStyle: 'solid' },
            ]}
          >
            <ThemedText
              type="smallBold"
              style={{ color: isFilled ? theme.textOnPrimary : theme.textSecondary }}
            >
              {isFilled ? '✓' : i + 1}
            </ThemedText>
          </ThemedView>
        ))}
      </ThemedView>

      {group.status === 'CONFIRMED' && group.courtBooked ? (
        <Animated.View style={{ opacity, alignItems: 'center', gap: Spacing.two }}>
          <ThemedText style={[styles.celebrate, { color: theme.primary }]}>
            Match confirmé, terrain réservé !
          </ThemedText>
          <Pressable onPress={() => router.push(`/chat/${group.id}`)} style={styles.chatRow}>
            <ThemedView style={styles.chatIconWrap}>
              <ChatIcon color={theme.text} />
              <ThemedView style={styles.chatBadgePos}>
                <UnreadBadge count={group.unreadCount} />
              </ThemedView>
            </ThemedView>
            <PrimaryButton
              label="Voir le chat"
              variant="outline"
              onPress={() => router.push(`/chat/${group.id}`)}
              style={styles.chatButton}
            />
          </Pressable>
        </Animated.View>
      ) : group.status === 'CONFIRMED' ? (
        <Animated.View style={{ opacity, alignItems: 'center', gap: Spacing.two }}>
          <ThemedText style={[styles.celebrate, { color: theme.primary }]}>
            Groupe complet : réservez le terrain !
          </ThemedText>
          <Pressable onPress={() => router.push(`/chat/${group.id}`)} style={styles.chatRow}>
            <ThemedView style={styles.chatIconWrap}>
              <ChatIcon color={theme.text} />
              <ThemedView style={styles.chatBadgePos}>
                <UnreadBadge count={group.unreadCount} />
              </ThemedView>
            </ThemedView>
            <PrimaryButton
              label="Ouvrir le chat"
              onPress={() => router.push(`/chat/${group.id}`)}
              style={styles.chatButton}
            />
          </Pressable>
        </Animated.View>
      ) : isFull ? (
        <Animated.View style={{ opacity, alignItems: 'center', gap: Spacing.two }}>
          <ThemedText style={[styles.celebrate, { color: theme.primary }]}>Groupe complet !</ThemedText>
          <Pressable onPress={() => router.push(`/chat/${group.id}`)} style={styles.chatRow}>
            <ThemedView style={styles.chatIconWrap}>
              <ChatIcon color={theme.text} />
              <ThemedView style={styles.chatBadgePos}>
                <UnreadBadge count={group.unreadCount} />
              </ThemedView>
            </ThemedView>
            <PrimaryButton
              label="Rejoindre le chat"
              onPress={() => router.push(`/chat/${group.id}`)}
              style={styles.chatButton}
            />
          </Pressable>
        </Animated.View>
      ) : (
        <ThemedView style={styles.waitingBlock}>
          <ThemedView style={[styles.barTrack, { backgroundColor: theme.border }]}>
            <ThemedView
              style={[styles.barFill, { width: `${(filled / 4) * 100}%`, backgroundColor: filled === 3 ? theme.accent : theme.primary }]}
            />
          </ThemedView>
          <ThemedText type="smallBold" style={{ color: filled === 3 ? theme.accent : theme.textSecondary }}>
            {filled === 3 ? 'Plus qu’un joueur !' : `${filled} / 4 joueurs réunis`}
          </ThemedText>
          <InviteButton group={group} />
        </ThemedView>
      )}
    </Card>
  );
}

/** Ni complet ni fixé : le groupe attend des joueurs, ou il a été annulé faute de joueurs. */
const isWaiting = (g: MatchGroup) => (g.status === 'OPEN' || g.status === 'CANCELLED') && g.time !== null;

/** Minutes dans la journée, la nuit (après minuit) venant après le soir. */
function playOrder(time: string | null) {
  if (!time) return 0;
  const [h, m] = time.split(':').map(Number);
  return (isNightTime(time) ? h + 24 : h) * 60 + m;
}

/** Les groupes d'un même jour qui attendent encore des joueurs : une ligne par horaire. */
function WaitingCard({ groups }: { groups: MatchGroup[] }) {
  const theme = useTheme();
  const { date, level, region } = groups[0];
  const open = groups.filter((g) => g.status === 'OPEN');
  const fullest = open.sort((a, b) => b.members.length - a.members.length)[0];

  return (
    <Card style={styles.card}>
      <ThemedView style={styles.cardHeader}>
        <ThemedText type="subtitle" style={styles.dayName}>
          {formatDateLabel(date)}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.level}>
          Niveau {level} · {region}
        </ThemedText>
      </ThemedView>

      {groups.map((group) => {
        const filled = group.members.length;
        const color = filled === 3 ? theme.accent : theme.primary;
        return (
          <ThemedView key={group.id} style={styles.waitingRow}>
            <ThemedView style={styles.waitingTime}>
              <ThemedText style={styles.waitingHour}>{group.time}</ThemedText>
              {isNightTime(group.time!) && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.waitingNote}>
                  après minuit
                </ThemedText>
              )}
              {group.isDuo && (
                <ThemedText type="small" style={[styles.waitingNote, { color: theme.primary }]}>
                  binôme
                </ThemedText>
              )}
            </ThemedView>
            {group.status === 'CANCELLED' ? (
              <ThemedView style={styles.cancelled}>
                <ThemedText type="smallBold" themeColor="danger">
                  Partie annulée
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.waitingNote}>
                  Il manquait {4 - filled} joueur{4 - filled > 1 ? 's' : ''} 1h avant.
                </ThemedText>
              </ThemedView>
            ) : (
              <>
                <ThemedView style={[styles.barTrack, styles.waitingBar, { backgroundColor: theme.border }]}>
                  <ThemedView style={[styles.barFill, { width: `${(filled / 4) * 100}%`, backgroundColor: color }]} />
                </ThemedView>
                <ThemedText type="smallBold" style={{ color: filled === 3 ? theme.accent : theme.textSecondary }}>
                  {filled} / 4
                </ThemedText>
              </>
            )}
          </ThemedView>
        );
      })}

      {fullest && <InviteButton group={fullest} />}
    </Card>
  );
}

export default function MatchingScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [groups, setGroups] = useState<MatchGroup[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [invites, setInvites] = useState<DuoInvite[]>([]);

  const loadStatus = useCallback(async () => {
    if (!token) return;
    try {
      const result = await api.getMatchStatus(token);
      setGroups(result.groups);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Chargement impossible');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!token) return;
    const fetchUnread = () => {
      api.getUnreadDmCount(token).then((res) => setUnreadCount(res.count));
      api.getDuoInvites(token).then((res) => setInvites(res.received)).catch(() => {});
    };
    fetchUnread();
    const unreadInterval = setInterval(fetchUnread, 15000);
    const statusInterval = setInterval(async () => {
      const status = await api.getMatchStatus(token);
      setGroups(status.groups);
    }, 30000);
    return () => {
      clearInterval(unreadInterval);
      clearInterval(statusInterval);
    };
  }, [token]);

  const visibleGroups = groups.filter((g) => !isExpiredGroup(g));
  // Les groupes complets d'abord, chacun sa carte ; ceux qui attendent des joueurs sont réunis par jour.
  const bySlot = [...visibleGroups].sort((a, b) => a.date.localeCompare(b.date) || playOrder(a.time) - playOrder(b.time));
  const decidedGroups = bySlot.filter((g) => !isWaiting(g));
  const waitingDays = [...new Set(bySlot.filter(isWaiting).map((g) => g.date))].map((date) =>
    bySlot.filter((g) => isWaiting(g) && g.date === date)
  );
  const hasDuoGroup = visibleGroups.some((g) => g.isDuo);
  const firstInvite = invites[0];

  if (isLoading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
        <ThemedText themeColor="textSecondary">Chargement de tes groupes...</ThemedText>
      </ThemedView>
    );
  }

  if (loadError) {
    return (
      <ThemedView style={styles.centered}>
        <ThemedText themeColor="danger">{loadError}</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="title" style={styles.title}>
          Mes <ThemedText type="serif" style={{ color: theme.primary, fontSize: 50, lineHeight: 46 }}>groupes</ThemedText>
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          Un groupe par horaire choisi. Dès qu'un groupe atteint 4 joueurs, le match est fixé et son chat s'ouvre. S'il manque quelqu'un 1h avant, la partie est annulée.
        </ThemedText>

        <ThemedView style={styles.quickLinks}>
          {[
            { href: '/duo', label: 'Binôme', badge: 0 },
          ].map((item) => (
            <Pressable
              key={item.href}
              onPress={() => router.push(item.href as never)}
              style={({ pressed }) => [
                styles.chip,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <ThemedText type="smallBold">{item.label}</ThemedText>
              <UnreadBadge count={item.badge} />
            </Pressable>
          ))}
        </ThemedView>

        {firstInvite && (
          <Pressable
            onPress={() => router.push('/messages')}
            style={[styles.inviteBanner, { backgroundColor: 'rgba(255,138,61,0.1)', borderColor: 'rgba(255,138,61,0.45)' }]}
          >
            <ThemedView style={{ flex: 1, gap: 2, backgroundColor: 'transparent' }}>
              <ThemedText type="smallBold">
                {invites.length > 1 ? `${invites.length} invitations en binôme` : `${firstInvite.from.name} te propose de jouer en binôme`}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Touche ici pour accepter ou refuser.
              </ThemedText>
            </ThemedView>
            <ThemedText style={{ color: theme.primary, fontSize: 20 }}>→</ThemedText>
          </Pressable>
        )}

        {!hasDuoGroup && (
          <PrimaryButton
            label="Chercher des partenaires"
            onPress={() => router.push('/availability')}
            style={styles.searchButton}
          />
        )}

        {visibleGroups.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.subtitle}>
            Tu n’as pas de groupe pour l’instant. Touche « Chercher des partenaires » et coche les jours où tu es libre.
          </ThemedText>
        )}

        {decidedGroups.map((group) => (
          <GroupCard key={group.id} group={group} />
        ))}
        {waitingDays.map((day) => (
          <WaitingCard key={day[0].date} groups={day} />
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three, padding: Spacing.four },
  content: {
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  title: { fontSize: 44, lineHeight: 46, alignSelf: 'flex-start' },
  subtitle: { fontSize: 14, alignSelf: 'flex-start', marginBottom: Spacing.one },
  quickLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, alignSelf: 'flex-start', marginBottom: Spacing.one },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  quickLink: { alignSelf: 'flex-start' },
  quickLinkRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, backgroundColor: 'transparent' },
  searchButton: { alignSelf: 'flex-start' },
  searchError: { fontSize: 14 },
  card: { width: '100%', gap: Spacing.two },
  cardHeader: { alignItems: 'center', gap: Spacing.half },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  doneBadge: { paddingVertical: 2, paddingHorizontal: Spacing.two, borderRadius: 999 },
  dayName: { fontSize: 26, lineHeight: 30, textAlign: 'center', flexShrink: 1 },
  level: { fontSize: 14 },
  levelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: Spacing.two },
  inviteBanner: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, padding: Spacing.three, borderRadius: 20, borderWidth: 1 },
  slotRow: { flexDirection: 'row', gap: Spacing.three, justifyContent: 'center', marginVertical: Spacing.one },
  slot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waitingBlock: { alignItems: 'center', gap: Spacing.two, width: '100%' },
  barTrack: { height: 6, borderRadius: 3, width: '100%', overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  waitingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, width: '100%' },
  waitingTime: { width: 84 },
  waitingHour: { fontSize: 18, lineHeight: 24, fontWeight: '500' },
  waitingNote: { fontSize: 12, lineHeight: 16 },
  cancelled: { flex: 1 },
  waitingBar: { flex: 1, width: undefined },
  celebrate: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  chatButton: { minWidth: 200 },
  chatRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  chatIconWrap: { position: 'relative' },
  chatIcon: { fontSize: 26 },
  chatBadgePos: { position: 'absolute', top: -6, right: -10 },
});
