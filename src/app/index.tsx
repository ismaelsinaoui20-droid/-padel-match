import { Redirect } from 'expo-router';

/** Le site s'ouvre toujours sur l'accueil, même pour un joueur déjà connecté. */
export default function Index() {
  return <Redirect href="/welcome" />;
}
