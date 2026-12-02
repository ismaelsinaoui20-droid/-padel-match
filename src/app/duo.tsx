import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type DuoInvite, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type Player = Pick<User, 'id' | 'name' | 'level' | 'region'>;

const STATUS: Record<DuoInvite['status'], { label: string; tone: 'accent' | 'primary' | 'danger' | 'neutral' }> = {
  PENDING: { label: 'En attente', tone: 'accent' },
  ACCEPTED: { label: 'Acceptée', tone: 'primary' },
  DECLINED: { label: 'Refusée', tone: 'danger' },
  CANCELLED: { label: 'Annulée', tone: 'neutral' },
};

export default function DuoScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Player[]>([]);
  const [selected, setSelected] = useState<Player | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Joueur à qui l'invitation vient d'être envoyée : affiche l'écran de confirmation. */
  const [sentTo, setSentTo] = useState<Player | null>(null);
  const [sent, setSent] = useState<DuoInvite[]>([]);

  const loadSent = useCallback(() => {
    if (!token) return;
    api
      .getDuoInvites(token)
      .then((res) => setSent(res.sent.filter((i) => i.status !== 'CANCELLED')))
      .catch(() => {});
  }, [token]);

  // Recharge les invitations envoyées à chaque retour sur l'écran (pour voir les réponses).
  useFocusEffect(loadSent);

  useEffect(() => {
    if (!token || !query.trim() || selected) {
      setResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      api.searchPlayers(token, query.trim()).then((res) => setResults(res.players));
    }, 250);
    return () => clearTimeout(timeout);
  }, [token, query, selected]);

  function selectPlayer(player: Player) {
    setSelected(player);
    setQuery(player.name);
    setResults([]);
  }

  async function handleSubmit() {
    if (!token || !selected) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.sendDuoInvite(token, selected.id);
      setSentTo(selected);
      loadSent();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible d’envoyer l’invitation');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function cancelInvite(id: string) {
    if (!token) return;
    try {
      await api.cancelDuoInvite(token, id);
    } catch {
      // déjà traitée entre-temps : la liste rechargée le montrera
    }
    loadSent();
  }

  function inviteSomeoneElse() {
    setSentTo(null);
    setSelected(null);
    setQuery('');
    setError(null);
  }

  // ───── Écran de confirmation, une fois l'invitation envoyée ─────
  if (sentTo) {
    return (
      <ThemedView style={styles.container}>
        <ThemedView style={[styles.content, styles.confirm]}>
          <View style={[styles.checkCircle, { borderColor: theme.primary }]}>
            <ThemedText style={{ color: theme.primary, fontSize: 40, lineHeight: 46 }}>✓</ThemedText>
          </View>
          <ThemedText type="title" style={[styles.title, { textAlign: 'center' }]}>
            Proposition envoyée
          </ThemedText>
          <ThemedText style={styles.confirmMain}>
            Ta proposition a bien été envoyée à <NoTranslate>{sentTo.name}</NoTranslate>.
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.confirmDetail}>
            <NoTranslate>{sentTo.name}</NoTranslate> la reçoit dans l’app (onglet Messages) et par email, et peut l’accepter ou la
            refuser. Tu seras prévenu par email dès qu’il y a une réponse, et tu la verras aussi sur cet écran.
          </ThemedText>
          <ThemedView style={styles.confirmButtons}>
            <PrimaryButton label="Voir mes groupes" onPress={() => router.replace('/matching')} />
            <PrimaryButton label="Inviter quelqu’un d’autre" variant="outline" onPress={inviteSomeoneElse} />
          </ThemedView>
        </ThemedView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText type="title" style={styles.title}>
          Jouer en binôme
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          Cherche ton partenaire par son nom : il reçoit ton invitation dans l’app et par email, et peut l’accepter ou la
          refuser. Vous devez avoir le même niveau et la même région.
        </ThemedText>

        <TextInput
          style={[styles.input, { borderColor: theme.border, color: theme.text }]}
          placeholder="Nom de ton partenaire…"
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setSelected(null);
            setError(null);
          }}
        />

        {!selected && results.length > 0 && (
          <FlatList
            data={results}
            scrollEnabled={false}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable onPress={() => selectPlayer(item)} style={[styles.option, { borderColor: theme.border }]}>
                <ThemedText>
                  <NoTranslate>{item.name}</NoTranslate>
                </ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.optionDetail}>
                  {item.level ?? 'Niveau non défini'} · {item.region ?? 'Région non définie'}
                </ThemedText>
              </Pressable>
            )}
          />
        )}

        {selected && (
          <Card style={styles.card}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
              PARTENAIRE CHOISI
            </ThemedText>
            <ThemedText type="subtitle" style={{ color: theme.primary }}>
              <NoTranslate>{selected.name}</NoTranslate>
            </ThemedText>
            {error && (
              <ThemedText themeColor="danger" style={styles.error}>
                {error}
              </ThemedText>
            )}
            <PrimaryButton
              label={isSubmitting ? 'Envoi…' : 'Envoyer l’invitation'}
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={styles.submit}
            />
          </Card>
        )}

        {sent.length > 0 && (
          <ThemedView style={styles.sentBlock}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
              TES INVITATIONS
            </ThemedText>
            {sent.map((invite) => (
              <Card key={invite.id} style={styles.sentRow}>
                <ThemedView style={{ flex: 1, gap: 4, backgroundColor: 'transparent' }}>
                  <ThemedText style={{ fontWeight: '500' }}>
                    <NoTranslate>{invite.to.name}</NoTranslate>
                  </ThemedText>
                  <Badge label={STATUS[invite.status].label} tone={STATUS[invite.status].tone} />
                </ThemedView>
                {invite.status === 'PENDING' && (
                  <Pressable onPress={() => cancelInvite(invite.id)} hitSlop={8}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Annuler
                    </ThemedText>
                  </Pressable>
                )}
              </Card>
            ))}
          </ThemedView>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    padding: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  confirm: { alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  checkCircle: { width: 96, height: 96, borderRadius: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.two },
  confirmMain: { textAlign: 'center', fontSize: 18, lineHeight: 26 },
  confirmDetail: { textAlign: 'center', fontSize: 15, lineHeight: 23, maxWidth: 440 },
  confirmButtons: { gap: Spacing.two, alignSelf: 'center', width: '100%', maxWidth: 360, marginTop: Spacing.two, backgroundColor: 'transparent' },
  title: { fontSize: 30, lineHeight: 36 },
  subtitle: { fontSize: 15, marginBottom: Spacing.one },
  input: {
    backgroundColor: 'rgba(8,19,41,0.6)',
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    fontSize: 16,
  },
  option: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: Spacing.one,
    gap: Spacing.half,
  },
  optionDetail: { fontSize: 12 },
  card: { gap: Spacing.two },
  label: { letterSpacing: 0.5 },
  error: { fontSize: 14 },
  submit: { marginTop: Spacing.one },
  sentBlock: { gap: Spacing.two, marginTop: Spacing.two },
  sentRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
});
