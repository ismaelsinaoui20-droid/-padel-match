import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/lib/auth-context';

/**
 * Écran de bannissement : recouvre toute l'application (en-têtes et barre du bas compris)
 * dès que le joueur connecté est banni. Il peut se connecter, mais ne voit que ça.
 */
export function BannedOverlay() {
  const { user, signOut } = useAuth();
  if (!user?.isBanned) return null;

  return (
    <View style={styles.overlay}>
      <ThemedText style={styles.title}>Vous avez été banni</ThemedText>

      <View style={styles.reasonBox}>
        <ThemedText type="eyebrow" style={styles.reasonLabel}>
          Motif
        </ThemedText>
        <ThemedText style={styles.reason}>{user.banReason || 'Aucun motif précisé.'}</ThemedText>
      </View>

      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/welcome');
        }}
        accessibilityRole="button"
        style={styles.logout}
      >
        <ThemedText type="link" style={styles.logoutText}>
          Se déconnecter
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    padding: 28,
  },
  title: {
    color: '#FF2D2D',
    fontSize: 46,
    lineHeight: 52,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -1.5,
  },
  reasonBox: { width: '100%', maxWidth: 480, gap: 8, alignItems: 'center' },
  reasonLabel: { color: '#8A8A8A', fontSize: 12 },
  reason: { color: '#fff', fontSize: 20, lineHeight: 28, textAlign: 'center' },
  logout: { marginTop: 12, padding: 10 },
  logoutText: { color: '#8A8A8A', fontSize: 15 },
});
