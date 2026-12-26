import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { api, type DuoInvite } from '@/lib/api';

/**
 * Invitation à jouer en binôme reçue : le joueur choisit d'accepter ou de refuser.
 * Rien n'est inscrit tant qu'il n'a pas accepté.
 */
export function DuoInviteCard({
  invite,
  token,
  onAccepted,
  onDeclined,
}: {
  invite: DuoInvite;
  token: string;
  onAccepted: (id: string) => void;
  onDeclined: (id: string) => void;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function answer(kind: 'accept' | 'decline') {
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'accept') {
        await api.acceptDuoInvite(token, invite.id);
        onAccepted(invite.id);
      } else {
        await api.declineDuoInvite(token, invite.id);
        onDeclined(invite.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de répondre pour le moment.');
      setBusy(null);
    }
  }

  return (
    <Card style={[styles.card, { borderColor: 'rgba(255,138,61,0.45)' }]}>
      <ThemedText type="eyebrow" style={{ color: theme.primary }}>
        Invitation en binôme
      </ThemedText>
      <ThemedText style={styles.name}>
        <NoTranslate>{invite.from.name}</NoTranslate> te propose de jouer en binôme
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.detail}>
        Niveau {invite.from.level ?? '?'} · {invite.from.region ?? '?'}. Si tu acceptes, vous serez inscrits ensemble pour
        les horaires où vous êtes libres tous les deux. Si tu refuses, rien ne change pour toi.
      </ThemedText>
      {error && (
        <ThemedText themeColor="danger" style={styles.error}>
          {error}
        </ThemedText>
      )}
      <View style={styles.buttons}>
        <PrimaryButton
          label={busy === 'accept' ? 'Un instant…' : 'Accepter'}
          onPress={() => answer('accept')}
          disabled={busy !== null}
          style={styles.button}
        />
        <PrimaryButton
          label={busy === 'decline' ? 'Un instant…' : 'Refuser'}
          variant="outline"
          onPress={() => answer('decline')}
          disabled={busy !== null}
          style={styles.button}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  name: { fontSize: 20, lineHeight: 25, fontWeight: '500', letterSpacing: -0.5 },
  detail: { fontSize: 14, lineHeight: 21 },
  error: { fontSize: 14 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  button: { flexGrow: 1 },
});
