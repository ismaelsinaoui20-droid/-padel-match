import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { fieldStyle } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';

/**
 * Menu d'un joueur : l'enregistrer, le signaler ou le bloquer.
 * Utilisé dans le chat de groupe (bouton « ••• ») et dans les messages privés (appui sur son icône).
 */
export function PlayerMenu({
  token,
  player,
  onClose,
  onBlocked,
  initialView = 'menu',
}: {
  token: string | null;
  player: { id: string; name: string; isAdmin?: boolean };
  onClose: () => void;
  onBlocked?: () => void;
  initialView?: 'menu' | 'block';
}) {
  const theme = useTheme();
  const [view, setView] = useState<'menu' | 'report' | 'block' | 'feedback'>(initialView);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function handleSave() {
    if (!token || isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      await api.savePlayer(token, player.id);
      setFeedback('Joueur enregistré');
      setView('feedback');
      setTimeout(onClose, 700);
    } catch {
      setError("Impossible d'enregistrer ce joueur pour le moment.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleBlock() {
    if (!token || isBusy) return;
    setError(null);
    setIsBusy(true);
    try {
      await api.blockPlayer(token, player.id);
      setFeedback('Joueur bloqué');
      setView('feedback');
      setTimeout(() => {
        onClose();
        onBlocked?.();
      }, 700);
    } catch {
      setError('Impossible de bloquer ce joueur pour le moment.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSubmitReport() {
    if (!token || isBusy) return;
    if (!reason.trim()) {
      setError('Indique la raison du signalement.');
      return;
    }
    setError(null);
    setIsBusy(true);
    try {
      await api.reportPlayer(token, player.id, reason.trim());
      setFeedback('Joueur signalé');
      setView('feedback');
      setTimeout(onClose, 700);
    } catch (e) {
      setError(
        e instanceof Error && e.message.includes('administrator')
          ? "Tu ne peux pas signaler l'administrateur."
          : "Impossible d'envoyer le signalement pour le moment."
      );
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.head}>
            <Avatar id={player.id} name={player.name} size={36} />
            <ThemedText style={{ fontSize: 17, fontWeight: '600', letterSpacing: -0.4 }}>
              <NoTranslate>{player.name}</NoTranslate>
            </ThemedText>
          </View>

          {view === 'menu' && (
            <>
              <Pressable style={styles.item} onPress={handleSave} disabled={isBusy}>
                <ThemedText>Enregistrer le joueur</ThemedText>
              </Pressable>
              {!player.isAdmin && (
                <Pressable
                  style={styles.item}
                  onPress={() => {
                    setError(null);
                    setView('report');
                  }}
                >
                  <ThemedText themeColor="danger">Signaler le joueur</ThemedText>
                </Pressable>
              )}
              {!player.isAdmin && (
                <Pressable
                  style={styles.item}
                  onPress={() => {
                    setError(null);
                    setView('block');
                  }}
                >
                  <ThemedText themeColor="danger">Bloquer le joueur</ThemedText>
                </Pressable>
              )}
              {error && (
                <ThemedText themeColor="danger" type="small">
                  {error}
                </ThemedText>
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
                  setError(null);
                }}
                multiline
                numberOfLines={3}
              />
              {error && (
                <ThemedText themeColor="danger" type="small">
                  {error}
                </ThemedText>
              )}
              <PrimaryButton
                label={isBusy ? 'Envoi...' : 'Envoyer le signalement'}
                onPress={handleSubmitReport}
                disabled={isBusy}
              />
            </View>
          )}

          {view === 'block' && (
            <View style={styles.reportForm}>
              <ThemedText themeColor="textSecondary" style={styles.reportLabel}>
                Vous ne pourrez plus vous écrire en privé, vous trouver dans la recherche, ni être mis dans un nouveau
                groupe ensemble. Il ne sera pas prévenu. Si vous êtes déjà dans le même groupe, vous y restez.
              </ThemedText>
              {error && (
                <ThemedText themeColor="danger" type="small">
                  {error}
                </ThemedText>
              )}
              <PrimaryButton label={isBusy ? 'Blocage...' : 'Bloquer'} onPress={handleBlock} disabled={isBusy} />
              <PrimaryButton label="Annuler" variant="outline" onPress={onClose} disabled={isBusy} />
            </View>
          )}

          {view === 'feedback' && feedback && <ThemedText style={styles.feedback}>{feedback}</ThemedText>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(3,8,20,0.7)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 320,
    padding: 20,
    gap: 6,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  item: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.04)' },
  feedback: { textAlign: 'center', paddingVertical: 10, fontSize: 15 },
  reportForm: { gap: 10 },
  reportLabel: { fontSize: 13 },
  reportInput: { fontSize: 15, minHeight: 84, textAlignVertical: 'top' },
});
