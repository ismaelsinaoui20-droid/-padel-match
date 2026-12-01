import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Socket } from 'socket.io-client';

import { Avatar } from '@/components/avatar';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { fieldStyle } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useStickToBottom } from '@/hooks/use-stick-to-bottom';
import { useTheme } from '@/hooks/use-theme';
import { api, type CourtBookingVote, type MatchGroup, type Message, type TimeVote } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatClock, formatDateLabel } from '@/lib/format-date';
import { mergeMessages } from '@/lib/merge-messages';
import { createChatSocket } from '@/lib/socket';

/** Créneaux proposables : toutes les 30 minutes, de 06:00 à 23:30, rangés par moment de la journée. */
function slotsBetween(fromHour: number, toHour: number): string[] {
  const out: string[] = [];
  for (let h = fromHour; h < toHour; h++) {
    const hh = String(h).padStart(2, '0');
    out.push(`${hh}:00`, `${hh}:30`);
  }
  return out;
}
const TIME_PERIODS = [
  { label: 'Matin', slots: slotsBetween(6, 12) },
  { label: 'Après-midi', slots: slotsBetween(12, 18) },
  { label: 'Soir', slots: slotsBetween(18, 24) },
];

/** Sur les petits écrans (téléphones), les panneaux se resserrent pour laisser la place aux messages. */
function useCompact() {
  return useWindowDimensions().height < 760;
}

/**
 * Icône d'un membre : au survol de la souris elle s'agrandit et affiche son nom ;
 * un appui ouvre la discussion privée (sauf sur sa propre icône).
 */
function AvatarLink({
  id,
  name,
  size,
  isMe,
  tooltip,
  style,
  ringStyle,
}: {
  id: string;
  name: string;
  size?: number;
  isMe: boolean;
  /** Position du nom : sous l'icône et calé à droite (en-tête), ou au-dessus et calé à gauche (messages). */
  tooltip: 'below' | 'above';
  style?: StyleProp<ViewStyle>;
  ringStyle?: StyleProp<ViewStyle>;
}) {
  const [hovered, setHovered] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scale, { toValue: hovered ? 1.3 : 1, friction: 6, tension: 140, useNativeDriver: true }).start();
  }, [hovered, scale]);

  function openChat() {
    setHovered(false);
    router.push({ pathname: '/dm/[userId]', params: { userId: id, name } });
  }

  return (
    <View style={[style, hovered && styles.avatarRaised]}>
      <Pressable
        onPress={isMe ? undefined : openChat}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        accessibilityRole={isMe ? undefined : 'button'}
        accessibilityLabel={isMe ? `${name} (toi)` : `Message privé à ${name}`}
        style={({ pressed }) => [isMe && styles.avatarSelf, pressed && !isMe && { opacity: 0.7 }]}
      >
        <Animated.View style={[ringStyle, { transform: [{ scale }] }]}>
          <Avatar id={id} name={name} size={size} />
        </Animated.View>
      </Pressable>
      {hovered && (
        <View style={[styles.tooltipAnchor, tooltip === 'below' ? styles.tooltipBelow : styles.tooltipAbove]}>
          <View style={styles.tooltip}>
            <ThemedText numberOfLines={1} style={styles.tooltipText}>
              <NoTranslate>{name}</NoTranslate>
              {isMe ? ' (toi)' : ''}
            </ThemedText>
          </View>
        </View>
      )}
    </View>
  );
}

/** En-tête : date, niveau/région, joueurs et progression Horaire → Terrain → Match. */
function GroupHeader({ group, currentUserId }: { group: MatchGroup; currentUserId: string | undefined }) {
  const theme = useTheme();
  const compact = useCompact();
  const timeDone = group.status === 'CONFIRMED';
  const courtDone = timeDone && group.courtBooked;
  const steps = [
    { label: 'Horaire', done: timeDone },
    { label: 'Terrain', done: courtDone },
    { label: 'Match', done: courtDone },
  ];
  const currentIndex = steps.findIndex((s) => !s.done);

  return (
    <View style={[styles.header, compact && styles.headerCompact]}>
      <View style={styles.headerTop}>
        <View style={{ gap: 2, flexShrink: 1 }}>
          <ThemedText type="eyebrow" style={{ color: theme.primary }}>
            {group.level} · {group.region}
          </ThemedText>
          <ThemedText style={[styles.headerDate, compact && styles.headerDateCompact]}>{formatDateLabel(group.date)}</ThemedText>
        </View>
        <View style={styles.faces}>
          {group.members.map((m, i) => (
            <AvatarLink
              key={m.id}
              id={m.userId}
              name={m.user.name}
              size={34}
              isMe={m.userId === currentUserId}
              tooltip="below"
              style={{ marginLeft: i === 0 ? 0 : -4 }}
              ringStyle={styles.faceRing}
            />
          ))}
        </View>
      </View>

      <View style={styles.stepper}>
        {steps.map((s, i) => {
          const current = i === currentIndex;
          return (
            <View key={s.label} style={styles.step}>
              <View
                style={[
                  styles.stepDot,
                  s.done && { backgroundColor: theme.primary, borderColor: theme.primary },
                  current && { borderColor: theme.primary },
                ]}
              >
                {s.done && <ThemedText style={{ color: theme.textOnPrimary, fontSize: 11, lineHeight: 13, fontWeight: '800' }}>✓</ThemedText>}
              </View>
              <ThemedText type="small" style={{ color: s.done || current ? theme.text : theme.textSecondary, fontSize: 13 }}>
                {s.label}
              </ThemedText>
              {i < steps.length - 1 && <View style={[styles.stepLine, s.done && { backgroundColor: theme.primary }]} />}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function ConfirmedBanner({ group }: { group: MatchGroup }) {
  const theme = useTheme();
  const compact = useCompact();
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: true }),
    ]).start();
  }, [opacity, scale]);

  return (
    <Animated.View
      style={[
        styles.confirmedBox,
        compact && styles.confirmedBoxCompact,
        { opacity, transform: [{ scale }], borderColor: 'rgba(255,138,61,0.4)' },
      ]}
    >
      <ThemedText style={styles.confirmedEmoji}>{group.courtBooked ? '🎾🔒' : '🎾'}</ThemedText>
      <View style={{ flex: 1, gap: 2 }}>
        <ThemedText style={[styles.confirmedTitle, { color: theme.primary }]}>
          Match confirmé · {formatDateLabel(group.date)} à {group.confirmedTime}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.confirmedSubtitle}>
          {group.courtBooked ? 'La discussion est désormais verrouillée.' : "Il ne reste plus qu'à réserver le terrain !"}
        </ThemedText>
      </View>
    </Animated.View>
  );
}

/** Grille des horaires : toucher un créneau le propose (ou vote pour lui s'il est déjà proposé). */
function TimePickerModal({
  dateLabel,
  proposed,
  onPick,
  onClose,
}: {
  dateLabel: string;
  proposed: Set<string>;
  onPick: (time: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { height } = useWindowDimensions();

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <Pressable style={[styles.pickerCard, { maxHeight: height * 0.86 }]} onPress={() => {}}>
          <View style={styles.pickerHead}>
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText type="eyebrow" style={{ color: theme.primary }}>
                {dateLabel}
              </ThemedText>
              <ThemedText style={styles.pickerTitle}>Choisis un horaire</ThemedText>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={8} style={styles.pickerClose}>
              <ThemedText themeColor="textSecondary" style={{ fontSize: 16, lineHeight: 18 }}>
                ✕
              </ThemedText>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {TIME_PERIODS.map((period) => (
              <View key={period.label} style={{ gap: 8 }}>
                <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  {period.label}
                </ThemedText>
                <View style={styles.slotGrid}>
                  {period.slots.map((time) => {
                    const isProposed = proposed.has(time);
                    return (
                      <Pressable
                        key={time}
                        onPress={() => onPick(time)}
                        accessibilityRole="button"
                        accessibilityLabel={`Proposer ${time}`}
                        style={({ pressed }) => [
                          styles.slot,
                          isProposed && { borderColor: theme.primary, backgroundColor: 'rgba(255,138,61,0.12)' },
                          pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] },
                        ]}
                      >
                        <ThemedText style={[styles.slotText, isProposed && { color: theme.primary }]}>{time}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function TimeProposalBar({
  group,
  currentUserId,
  onPropose,
}: {
  group: MatchGroup;
  currentUserId: string | undefined;
  onPropose: (time: string) => void;
}) {
  const theme = useTheme();
  const compact = useCompact();
  const [pickerOpen, setPickerOpen] = useState(false);

  const votesByTime = useMemo(() => {
    const map = new Map<string, TimeVote[]>();
    for (const vote of group.timeVotes) {
      const list = map.get(vote.time) ?? [];
      list.push(vote);
      map.set(vote.time, list);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [group.timeVotes]);

  const total = group.members.length;

  return (
    <View style={[styles.panel, compact && styles.panelCompact]}>
      {/* Sur petit écran, le titre disparaît dès que les cartes de vote suffisent à situer le panneau. */}
      {!(compact && votesByTime.length > 0) && (
        <ThemedText type="eyebrow" themeColor="textSecondary">
          Horaire du match
        </ThemedText>
      )}

      {votesByTime.length > 0 && (
        <>
          <View style={styles.voteRow}>
            {votesByTime.map(([time, votes]) => {
              const meIncluded = votes.some((v) => v.userId === currentUserId);
              return (
                <Pressable
                  key={time}
                  onPress={() => onPropose(time)}
                  style={({ pressed }) => [
                    styles.voteCard,
                    compact && styles.voteCardCompact,
                    meIncluded && { borderColor: theme.primary, backgroundColor: 'rgba(255,138,61,0.10)' },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={styles.voteTop}>
                    <ThemedText style={[styles.voteTime, compact && styles.voteTimeCompact, meIncluded && { color: theme.primary }]}>{time}</ThemedText>
                    {compact && (
                      <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12 }}>
                        {votes.length}/{total}
                      </ThemedText>
                    )}
                    {meIncluded && <ThemedText style={{ color: theme.primary, fontSize: 14, fontWeight: '800' }}>✓</ThemedText>}
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.min(100, (votes.length / Math.max(total, 1)) * 100)}%`, backgroundColor: theme.primary }]} />
                  </View>
                  {!compact && (
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12 }}>
                      {votes.length}/{total} d'accord
                    </ThemedText>
                  )}
                </Pressable>
              );
            })}
          </View>
          <ThemedText themeColor="textSecondary" style={styles.hint}>
            {compact
              ? 'Touche un horaire pour voter.'
              : "Touche un horaire pour voter pour lui. Il est validé quand tout le monde est d'accord."}
          </ThemedText>
        </>
      )}

      <PrimaryButton
        label="Proposer un horaire"
        onPress={() => setPickerOpen(true)}
        style={compact ? styles.proposeButtonCompact : styles.proposeButton}
      />

      {pickerOpen && (
        <TimePickerModal
          dateLabel={formatDateLabel(group.date)}
          proposed={new Set(votesByTime.map(([time]) => time))}
          onPick={(time) => {
            setPickerOpen(false);
            onPropose(time);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </View>
  );
}

function CourtBookingBar({
  group,
  currentUserId,
  onConfirm,
}: {
  group: MatchGroup;
  currentUserId: string | undefined;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const compact = useCompact();
  const meConfirmed = group.courtBookingVotes.some((v) => v.userId === currentUserId);
  const total = group.members.length;
  const done = group.courtBookingVotes.length;

  return (
    <View style={[styles.panel, compact && styles.panelCompact]}>
      <ThemedText type="eyebrow" themeColor="textSecondary">
        Terrain réservé ?
      </ThemedText>
      <View style={styles.dotsRow}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.courtDot, i < done && { backgroundColor: theme.primary, borderColor: theme.primary }]} />
        ))}
        <ThemedText type="small" themeColor="textSecondary" style={{ marginLeft: 6 }}>
          {done}/{total} confirment avoir réservé
        </ThemedText>
      </View>
      <PrimaryButton
        label={meConfirmed ? '✓ Réservation confirmée' : 'Le terrain est réservé'}
        onPress={onConfirm}
        disabled={meConfirmed}
        variant={meConfirmed ? 'outline' : 'solid'}
      />
    </View>
  );
}

function PlayerMenu({
  token,
  player,
  onClose,
}: {
  token: string | null;
  player: { id: string; name: string; isAdmin?: boolean };
  onClose: () => void;
}) {
  const theme = useTheme();
  const [view, setView] = useState<'menu' | 'report' | 'feedback'>('menu');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);

  async function handleSave() {
    if (!token) return;
    await api.savePlayer(token, player.id);
    setFeedback('✅ Joueur enregistré');
    setView('feedback');
    setTimeout(onClose, 700);
  }

  async function handleSubmitReport() {
    if (!token) return;
    if (!reason.trim()) {
      setReportError('Indique la raison du signalement.');
      return;
    }
    await api.reportPlayer(token, player.id, reason.trim());
    setFeedback('🚩 Joueur signalé');
    setView('feedback');
    setTimeout(onClose, 700);
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <Pressable style={styles.menuCard} onPress={() => {}}>
          <View style={styles.menuHead}>
            <Avatar id={player.id} name={player.name} size={36} />
            <ThemedText style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.4 }}>
              <NoTranslate>{player.name}</NoTranslate>
            </ThemedText>
          </View>

          {view === 'menu' && (
            <>
              <Pressable style={styles.menuItem} onPress={handleSave}>
                <ThemedText>⭐ Enregistrer le joueur</ThemedText>
              </Pressable>
              {!player.isAdmin && (
                <Pressable style={styles.menuItem} onPress={() => setView('report')}>
                  <ThemedText themeColor="danger">🚩 Signaler le joueur</ThemedText>
                </Pressable>
              )}
            </>
          )}

          {view === 'report' && (
            <View style={styles.reportForm}>
              <ThemedText themeColor="textSecondary" style={styles.reportLabel}>
                Pourquoi signales-tu <NoTranslate>{player.name}</NoTranslate> ?
              </ThemedText>
              <TextInput
                style={[fieldStyle, styles.reportInput, { color: theme.text }]}
                placeholder="Décris le problème..."
                placeholderTextColor={theme.textSecondary}
                value={reason}
                onChangeText={(text) => {
                  setReason(text);
                  setReportError(null);
                }}
                multiline
                numberOfLines={3}
              />
              {reportError && <ThemedText themeColor="danger">{reportError}</ThemedText>}
              <PrimaryButton label="Envoyer le signalement" onPress={handleSubmitReport} />
            </View>
          )}

          {view === 'feedback' && feedback && <ThemedText style={styles.menuFeedback}>{feedback}</ThemedText>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function ChatScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { token, user } = useAuth();
  const theme = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [group, setGroup] = useState<MatchGroup | null>(null);
  const [draft, setDraft] = useState('');
  const [menuPlayer, setMenuPlayer] = useState<{ id: string; name: string; isAdmin?: boolean } | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const { listProps, stickToBottom } = useStickToBottom<Message>();

  useEffect(() => {
    if (!token || !groupId) return;

    api.getMessages(token, groupId).then((res) => {
      setMessages((prev) => mergeMessages(prev, res.messages));
    });
    api.getMatchStatus(token).then((res) => setGroup(res.groups.find((g) => g.id === groupId) ?? null));

    const socket = createChatSocket(token);
    socketRef.current = socket;
    socket.emit('join_group', groupId);
    socket.on('new_message', (message: Message) => {
      setMessages((prev) => mergeMessages(prev, [message]));
    });
    socket.on('time_votes_updated', ({ votes }: { groupId: string; votes: TimeVote[] }) => {
      setGroup((prev) => (prev ? { ...prev, timeVotes: votes } : prev));
    });
    socket.on('match_confirmed', ({ time }: { groupId: string; time: string }) => {
      setGroup((prev) => (prev ? { ...prev, status: 'CONFIRMED', confirmedTime: time } : prev));
    });
    socket.on('court_votes_updated', ({ votes }: { groupId: string; votes: CourtBookingVote[] }) => {
      setGroup((prev) => (prev ? { ...prev, courtBookingVotes: votes } : prev));
    });
    socket.on('court_booked_confirmed', () => {
      setGroup((prev) => (prev ? { ...prev, courtBooked: true } : prev));
    });

    return () => {
      socket.disconnect();
    };
  }, [token, groupId]);

  function handleSend() {
    if (!draft.trim() || !socketRef.current) return;
    socketRef.current.emit('send_message', { groupId, content: draft.trim() });
    setDraft('');
    stickToBottom();
  }

  function handlePropose(time: string) {
    socketRef.current?.emit('propose_time', { groupId, time });
  }

  function handleConfirmCourtBooked() {
    socketRef.current?.emit('confirm_court_booked', { groupId });
  }

  const isTimeConfirmed = group?.status === 'CONFIRMED';
  const isLocked = isTimeConfirmed && group?.courtBooked;
  const canSend = draft.trim().length > 0;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.column}>
        {group && <GroupHeader group={group} currentUserId={user?.id} />}
        {isTimeConfirmed && group && <ConfirmedBanner group={group} />}

        <FlatList
          {...listProps}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText style={{ fontSize: 34 }}>👋</ThemedText>
              <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
                Dis bonjour à ton groupe et proposez un horaire pour jouer !
              </ThemedText>
            </View>
          }
          renderItem={({ item }) => {
            if (!item.user) {
              return (
                <View style={styles.systemRow}>
                  <View style={styles.systemBubble}>
                    <ThemedText type="eyebrow" style={{ color: theme.primary, fontSize: 10 }}>
                      🎾 <NoTranslate>Padel Match</NoTranslate>
                    </ThemedText>
                    <ThemedText style={{ fontSize: 14, lineHeight: 20 }}>{item.content}</ThemedText>
                  </View>
                </View>
              );
            }

            const isMe = item.userId === user?.id;
            const isAdminMessage = item.user.isAdmin;
            const mine = isMe && !isAdminMessage;
            return (
              <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
                {!isMe && <AvatarLink id={item.user.id} name={item.user.name} size={30} isMe={false} tooltip="above" />}
                <View style={{ maxWidth: '78%', gap: 3, alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                  {!isMe && (
                    <View style={styles.authorRow}>
                      <ThemedText type="smallBold" style={[styles.author, { color: isAdminMessage ? theme.primary : theme.textSecondary }]}>
                        {isAdminMessage ? '🎾 ' : ''}
                        <NoTranslate>{item.user.name}</NoTranslate>
                      </ThemedText>
                      <Pressable
                        onPress={() => setMenuPlayer({ id: item.user!.id, name: item.user!.name, isAdmin: isAdminMessage })}
                        hitSlop={8}
                      >
                        <ThemedText themeColor="textSecondary" style={styles.menuButtonText}>
                          •••
                        </ThemedText>
                      </Pressable>
                    </View>
                  )}
                  <View
                    style={[
                      styles.bubble,
                      mine
                        ? { backgroundColor: theme.primary, borderBottomRightRadius: 6 }
                        : { backgroundColor: 'rgba(255,255,255,0.07)', borderBottomLeftRadius: 6 },
                      isAdminMessage && { borderWidth: 1, borderColor: 'rgba(255,138,61,0.45)' },
                    ]}
                  >
                    <ThemedText style={{ color: mine ? theme.textOnPrimary : theme.text, fontSize: 15, lineHeight: 21 }}>
                      {item.content}
                    </ThemedText>
                  </View>
                  <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 10, opacity: 0.7 }}>
                    {formatClock(item.createdAt)}
                  </ThemedText>
                </View>
              </View>
            );
          }}
        />

        {!isTimeConfirmed && group && <TimeProposalBar group={group} currentUserId={user?.id} onPropose={handlePropose} />}

        {isTimeConfirmed && !group?.courtBooked && group && (
          <CourtBookingBar group={group} currentUserId={user?.id} onConfirm={handleConfirmCourtBooked} />
        )}

        {isLocked ? (
          <View style={styles.locked}>
            <ThemedText themeColor="textSecondary" style={styles.lockedText}>
              🔒 Chat verrouillé — horaire décidé et terrain réservé
            </ThemedText>
          </View>
        ) : (
          <View style={styles.inputRow}>
            <TextInput
              style={[fieldStyle, styles.input, { color: theme.text }]}
              placeholder="Écris un message..."
              placeholderTextColor={theme.textSecondary}
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={handleSend}
              returnKeyType="send"
            />
            <Pressable
              onPress={handleSend}
              accessibilityLabel="Envoyer"
              style={({ pressed }) => [
                styles.sendButton,
                { backgroundColor: canSend ? theme.primary : 'rgba(255,255,255,0.08)' },
                pressed && { transform: [{ scale: 0.92 }] },
              ]}
            >
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path
                  d="m5 12 7-7 7 7M12 19V5"
                  stroke={canSend ? theme.textOnPrimary : theme.textSecondary}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </Pressable>
          </View>
        )}
      </View>

      {menuPlayer && <PlayerMenu token={token} player={menuPlayer} onClose={() => setMenuPlayer(null)} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },

  header: {
    marginHorizontal: 12,
    marginTop: 10,
    padding: 16,
    gap: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  headerTop: { zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerDate: { fontSize: 26, lineHeight: 30, fontWeight: '500', letterSpacing: -1 },
  headerCompact: { marginTop: 6, padding: 12, gap: 8 },
  headerDateCompact: { fontSize: 20, lineHeight: 24 },
  faces: { flexDirection: 'row', alignItems: 'center' },
  faceRing: { borderRadius: 20, borderWidth: 2, borderColor: '#0C1A36' },
  avatarRaised: { zIndex: 10 },
  avatarSelf: { cursor: 'auto' },
  tooltipAnchor: { position: 'absolute', width: 220, pointerEvents: 'none' },
  tooltipBelow: { top: '100%', right: 0, marginTop: 8, alignItems: 'flex-end' },
  tooltipAbove: { bottom: '100%', left: 0, marginBottom: 8, alignItems: 'flex-start' },
  tooltip: {
    maxWidth: '100%',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  tooltipText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { flex: 1, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginLeft: 4, marginRight: 6 },

  confirmedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 12,
    marginTop: 8,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(255,138,61,0.08)',
  },
  confirmedBoxCompact: { marginTop: 6, padding: 10 },
  confirmedEmoji: { fontSize: 28 },
  confirmedTitle: { fontSize: 16, lineHeight: 21, fontWeight: '600', letterSpacing: -0.3 },
  confirmedSubtitle: { fontSize: 13 },

  list: { padding: 14, gap: 10, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 40 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  messageRowMe: { justifyContent: 'flex-end' },
  bubble: { borderRadius: 20, paddingVertical: 9, paddingHorizontal: 14 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  author: { fontSize: 12 },
  menuButtonText: { fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  systemRow: { alignItems: 'center' },
  systemBubble: {
    maxWidth: '88%',
    gap: 3,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,138,61,0.3)',
    backgroundColor: 'rgba(255,138,61,0.06)',
  },

  panel: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 14,
    gap: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  panelCompact: { marginBottom: 0, padding: 10, gap: 6, borderRadius: 18 },
  voteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  voteCard: {
    minWidth: 118,
    gap: 6,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  voteCardCompact: { minWidth: 104, gap: 4, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12 },
  voteTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  voteTimeCompact: { fontSize: 18, lineHeight: 22 },
  voteTime: { fontSize: 24, lineHeight: 28, fontWeight: '500', letterSpacing: -1 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  proposeButton: { minHeight: 48, paddingVertical: 10 },
  proposeButtonCompact: { minHeight: 44, paddingVertical: 8 },
  hint: { fontSize: 12, lineHeight: 17 },
  pickerCard: {
    width: '100%',
    maxWidth: 380,
    gap: 14,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  pickerHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  pickerTitle: { fontSize: 24, lineHeight: 28, fontWeight: '500', letterSpacing: -0.8 },
  pickerClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: {
    flexBasis: '22%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  slotText: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  courtDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' },

  inputRow: { flexDirection: 'row', gap: 8, padding: 12, alignItems: 'center' },
  input: { flex: 1, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 18 },
  sendButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  locked: { padding: 14, alignItems: 'center' },
  lockedText: { fontSize: 14 },

  menuOverlay: { flex: 1, backgroundColor: 'rgba(3,8,20,0.7)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  menuCard: {
    width: '100%',
    maxWidth: 320,
    padding: 20,
    gap: 6,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  menuHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  menuItem: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)' },
  menuFeedback: { textAlign: 'center', paddingVertical: 10, fontSize: 15 },
  reportForm: { gap: 10 },
  reportLabel: { fontSize: 13 },
  reportInput: { fontSize: 15, minHeight: 84, textAlignVertical: 'top' },
});
