import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Socket } from 'socket.io-client';

import { Avatar } from '@/components/avatar';
import { NoTranslate } from '@/components/no-translate';
import { PlayerMenu } from '@/components/player-menu';
import { fieldStyle } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useStickToBottom } from '@/hooks/use-stick-to-bottom';
import { useTheme } from '@/hooks/use-theme';
import { api, type DirectMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatClock, formatDayLabel } from '@/lib/format-date';
import { mergeMessages } from '@/lib/merge-messages';
import { createChatSocket } from '@/lib/socket';

export default function DirectChatScreen() {
  const { userId, name } = useLocalSearchParams<{ userId: string; name?: string }>();
  const { token, user } = useAuth();
  const theme = useTheme();
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const { listProps, stickToBottom } = useStickToBottom<DirectMessage>();

  useEffect(() => {
    if (!token || !userId) return;
    setLoadFailed(false);

    api
      .getDirectMessages(token, userId)
      .then((res) => {
        setMessages((prev) => mergeMessages(prev, res.messages));
      })
      .catch(() => setLoadFailed(true));

    const socket = createChatSocket(token);
    socketRef.current = socket;
    socket.emit('join_dm', { withUserId: userId });
    socket.on('new_dm', (message: DirectMessage) => {
      setMessages((prev) => mergeMessages(prev, [message]));
    });

    return () => {
      socket.disconnect();
    };
  }, [token, userId]);

  function handleSend() {
    if (!draft.trim() || !socketRef.current) return;
    socketRef.current.emit('send_dm', { withUserId: userId, content: draft.trim() });
    setDraft('');
    stickToBottom();
  }

  const canSend = draft.trim().length > 0;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Pressable
            onPress={() => setMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Enregistrer, signaler ou bloquer ${name ?? 'ce joueur'}`}
            style={({ pressed }) => pressed && { opacity: 0.7 }}
          >
            <Avatar id={userId ?? ''} name={name ?? ''} size={46} />
          </Pressable>
          <View style={{ flex: 1, gap: 2 }}>
            <ThemedText type="eyebrow" style={{ color: theme.primary }}>
              Message à
            </ThemedText>
            <ThemedText numberOfLines={1} style={styles.headerName}>
              {name ? <NoTranslate>{name}</NoTranslate> : 'Joueur'}
            </ThemedText>
          </View>
        </View>

        <FlatList
          {...listProps}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
                {loadFailed
                  ? "Impossible d'ouvrir cette discussion pour le moment."
                  : 'Envoie le premier message !'}
              </ThemedText>
            </View>
          }
          renderItem={({ item, index }) => {
            const isMe = item.senderId === user?.id;
            const day = formatDayLabel(item.createdAt);
            const newDay = index === 0 || formatDayLabel(messages[index - 1].createdAt) !== day;
            return (
              <View style={{ gap: 10 }}>
                {newDay && (
                  <ThemedText type="eyebrow" themeColor="textSecondary" style={styles.day}>
                    {day}
                  </ThemedText>
                )}
                <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
                  {!isMe && (
                    <Pressable
                      onPress={() => setMenuOpen(true)}
                      accessibilityRole="button"
                      accessibilityLabel={`Enregistrer, signaler ou bloquer ${name ?? 'ce joueur'}`}
                      style={({ pressed }) => pressed && { opacity: 0.7 }}
                    >
                      <Avatar id={item.senderId} name={name ?? ''} size={30} />
                    </Pressable>
                  )}
                  <View style={{ maxWidth: '78%', gap: 3, alignItems: isMe ? 'flex-end' : 'flex-start' }}>
                    <View
                      style={[
                        styles.bubble,
                        isMe
                          ? { backgroundColor: theme.primary, borderBottomRightRadius: 6 }
                          : { backgroundColor: 'rgba(255,255,255,0.07)', borderBottomLeftRadius: 6 },
                      ]}
                    >
                      <ThemedText style={{ color: isMe ? theme.textOnPrimary : theme.text, fontSize: 15, lineHeight: 21 }}>
                        {item.content}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.time}>
                      {formatClock(item.createdAt)}
                    </ThemedText>
                  </View>
                </View>
              </View>
            );
          }}
        />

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
      </View>

      {menuOpen && userId && (
        <PlayerMenu
          token={token}
          player={{ id: userId, name: name ?? 'Joueur' }}
          onClose={() => setMenuOpen(false)}
          onBlocked={() => router.replace('/messages')}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 12,
    marginTop: 10,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  headerName: { fontSize: 24, lineHeight: 28, fontWeight: '500', letterSpacing: -0.8 },
  list: { padding: 14, gap: 10, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 40 },
  day: { textAlign: 'center', fontSize: 10, marginVertical: 4 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  messageRowMe: { justifyContent: 'flex-end' },
  bubble: { borderRadius: 20, paddingVertical: 9, paddingHorizontal: 14 },
  time: { fontSize: 10, opacity: 0.7 },
  inputRow: { flexDirection: 'row', gap: 8, padding: 12, alignItems: 'center' },
  input: { flex: 1, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 18 },
  sendButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
