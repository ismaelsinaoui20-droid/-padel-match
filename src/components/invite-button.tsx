import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { MatchGroup } from '@/lib/api';
import { formatMatchDate } from '@/lib/format-date';

const APP_URL = 'https://padel-match-nine.vercel.app';

/** Message prérempli. Pour un groupe : l'ami doit choisir le même niveau, la même région, le même jour et le même horaire. */
function inviteMessage(group?: MatchGroup) {
  if (!group) {
    return `Je joue au padel avec Padel Match : on choisit son niveau, ses jours et ses horaires, et l'app forme des groupes de 4. Inscris-toi : ${APP_URL}`;
  }
  const details = `(${formatMatchDate(group.date, group.time)}, niveau ${group.level}, ${group.region})`;
  const missing = 4 - group.members.length;
  if (group.isDuo) {
    return `On cherche un binôme pour un match de padel ${details}. Inscris-toi sur Padel Match avec ton partenaire, choisissez ce niveau, cette région, ce jour et cet horaire : ${APP_URL}`;
  }
  return `Il manque ${missing} joueur${missing > 1 ? 's' : ''} pour un match de padel ${details}. Inscris-toi sur Padel Match, choisis ce niveau, cette région, ce jour et cet horaire : ${APP_URL}`;
}

type Network = {
  name: string;
  /** Adresse qui ouvre le réseau avec l'invitation déjà remplie. */
  url?: (message: string) => string;
  /** Réseaux qui n'acceptent pas de message prérempli : on le copie, le joueur le colle. */
  paste?: string;
};

const enc = encodeURIComponent;
const isPhone = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const NETWORKS: Network[] = [
  { name: 'WhatsApp', url: (m) => `https://wa.me/?text=${enc(m)}` },
  { name: 'Messenger', paste: 'https://www.messenger.com/' },
  { name: 'Instagram', paste: 'https://www.instagram.com/direct/inbox/' },
  { name: 'Facebook', paste: `https://www.facebook.com/sharer/sharer.php?u=${enc(APP_URL)}` },
  { name: 'TikTok', paste: 'https://www.tiktok.com/messages' },
  { name: 'Snapchat', paste: 'https://www.snapchat.com/' },
  { name: 'Gmail', url: (m) => `https://mail.google.com/mail/?view=cm&fs=1&su=${enc('Un match de padel ?')}&body=${enc(m)}` },
  { name: 'Telegram', url: (m) => `https://t.me/share/url?url=${enc(APP_URL)}&text=${enc(m.replace(APP_URL, '').trim())}` },
  { name: 'SMS', url: (m) => `sms:?&body=${enc(m)}` },
];

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Bouton d'invitation : propose les réseaux, et le menu de partage du téléphone quand il existe. */
export function InviteButton({ group, style }: { group?: MatchGroup; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<{ name: string; link?: string; copied: boolean } | null>(null);
  const message = inviteMessage(group);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  function close() {
    setOpen(false);
    setPending(null);
  }

  function start() {
    // Application installée : le menu du système suffit. Sur le web, on affiche notre liste.
    if (Platform.OS !== 'web') {
      Share.share({ message });
      return;
    }
    setOpen(true);
  }

  async function choose(network: Network) {
    if (network.url) {
      Linking.openURL(network.url(message));
      close();
      return;
    }
    // Sur téléphone, Messenger sait recevoir le lien directement.
    const link = network.name === 'Messenger' && isPhone() ? `fb-messenger://share?link=${enc(APP_URL)}` : network.paste;
    setPending({ name: network.name, link, copied: await copy(message) });
  }

  async function copyOnly() {
    setPending({ name: '', copied: await copy(message) });
  }

  const chip = ({ pressed }: { pressed: boolean }) => [
    styles.chip,
    { borderColor: theme.border },
    pressed && { opacity: 0.7 },
  ];

  return (
    <>
      <PrimaryButton label="Inviter un ami" variant="outline" onPress={start} style={style} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Fermer" />
          <View style={[styles.sheet, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <ThemedText type="subtitle" style={styles.title}>
                Inviter un ami
              </ThemedText>

              {pending ? (
                <>
                  <ThemedText style={styles.center}>
                    {pending.copied
                      ? pending.name
                        ? `Message copié. Ouvre ${pending.name}, choisis ton ami puis colle le message.`
                        : 'Message copié.'
                      : 'Copie impossible : sélectionne le message ci-dessous.'}
                  </ThemedText>
                  <ThemedText selectable type="small" themeColor="textSecondary" style={styles.center}>
                    {message}
                  </ThemedText>
                  {pending.link && (
                    <PrimaryButton label={`Ouvrir ${pending.name}`} onPress={() => Linking.openURL(pending.link!)} />
                  )}
                  <PrimaryButton label="Retour" variant="ghost" onPress={() => setPending(null)} />
                </>
              ) : (
                <>
                  {canShare && (
                    <PrimaryButton
                      label="Partager avec mes applis"
                      onPress={() => {
                        // Annuler le menu du téléphone n'est pas une erreur.
                        navigator.share({ text: message }).then(close).catch(() => {});
                      }}
                    />
                  )}
                  <View style={styles.grid}>
                    {NETWORKS.map((network) => (
                      <Pressable key={network.name} onPress={() => choose(network)} style={chip}>
                        <ThemedText type="smallBold">{network.name}</ThemedText>
                      </Pressable>
                    ))}
                    <Pressable onPress={copyOnly} style={chip}>
                      <ThemedText type="smallBold">Copier le message</ThemedText>
                    </Pressable>
                  </View>
                  <PrimaryButton label="Fermer" variant="ghost" onPress={close} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.three, backgroundColor: 'rgba(3,8,20,0.75)' },
  sheet: { width: '100%', maxWidth: 420, maxHeight: '90%', borderWidth: 1, borderRadius: 24, overflow: 'hidden' },
  sheetContent: { padding: Spacing.four, gap: Spacing.three },
  title: { fontSize: 24, lineHeight: 28, textAlign: 'center' },
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.two },
  chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 12, paddingHorizontal: Spacing.three, backgroundColor: 'rgba(255,255,255,0.04)' },
});
