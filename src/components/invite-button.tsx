import { Linking, type StyleProp, type ViewStyle } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import type { MatchGroup } from '@/lib/api';
import { formatDateLabel } from '@/lib/format-date';

const APP_URL = 'https://padel-match-nine.vercel.app';

/** Message prérempli. Pour un groupe : l'ami doit choisir le même niveau, la même ville et la même date. */
function inviteMessage(group?: MatchGroup) {
  if (!group) {
    return `Je joue au padel avec Padel Match : on choisit son niveau et ses dates, et l'app forme des groupes de 4. Inscris-toi : ${APP_URL}`;
  }
  const details = `le ${formatDateLabel(group.date)}, niveau ${group.level}, ${group.region}`;
  const missing = 4 - group.members.length;
  if (group.isDuo) {
    return `On cherche un binôme pour un match de padel ${details}. Inscris-toi sur Padel Match avec ton partenaire, choisissez ce niveau, cette ville et cette date : ${APP_URL}`;
  }
  return `Il manque ${missing} joueur${missing > 1 ? 's' : ''} pour un match de padel ${details}. Inscris-toi sur Padel Match, choisis ce niveau, cette ville et cette date : ${APP_URL}`;
}

/** Ouvre WhatsApp avec le message prêt à envoyer ; le joueur choisit le destinataire. */
export function InviteButton({ group, style }: { group?: MatchGroup; style?: StyleProp<ViewStyle> }) {
  return (
    <PrimaryButton
      label="Inviter un ami sur WhatsApp"
      variant="outline"
      onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(inviteMessage(group))}`)}
      style={style}
    />
  );
}
