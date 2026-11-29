import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CourtBackdrop } from '@/components/court-backdrop';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEPS = [
  { n: '1', text: 'Choisis ton niveau et tes dates' },
  { n: '2', text: 'On te met avec 3 joueurs de ton niveau' },
  { n: '3', text: 'Vous fixez l’horaire dans le chat' },
];

export default function WelcomeScreen() {
  const theme = useTheme();

  return (
    <ThemedView style={styles.container}>
      <CourtBackdrop />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.top}>
          <Image source={require('@/assets/images/icon.png')} style={styles.logo} contentFit="contain" />
          <View style={[styles.pill, { borderColor: theme.accent }]}>
            <ThemedText type="smallBold" style={{ color: theme.accent, letterSpacing: 1 }}>
              ● PADEL · TUNISIE
            </ThemedText>
          </View>
        </View>

        <View style={styles.middle}>
          <ThemedText type="title" style={styles.title}>
            Trouve tes{'\n'}
            <ThemedText type="title" style={[styles.title, { color: theme.primary }]}>
              3 partenaires
            </ThemedText>
            {'\n'}de padel
          </ThemedText>

          <View style={styles.steps}>
            {STEPS.map((s) => (
              <View key={s.n} style={styles.stepRow}>
                <View style={[styles.stepNum, { backgroundColor: theme.primary }]}>
                  <ThemedText type="smallBold" style={{ color: theme.textOnPrimary }}>
                    {s.n}
                  </ThemedText>
                </View>
                <ThemedText themeColor="textSecondary" style={styles.stepText}>
                  {s.text}
                </ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.duoHint}>
            👥 Tu veux jouer avec un ami ? Inscrivez-vous chacun, puis formez un binôme.
          </ThemedText>
          <PrimaryButton label="S'inscrire" onPress={() => router.push('/register')} />
          <PrimaryButton label="Se connecter" variant="outline" onPress={() => router.push('/login')} />
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.admin}
            onPress={() => router.push('/admin-login')}
          >
            Espace administration
          </ThemedText>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  top: { alignItems: 'center', gap: Spacing.three, paddingTop: Spacing.three },
  logo: { width: 84, height: 84, borderRadius: 20 },
  pill: { borderWidth: 1, borderRadius: 999, paddingVertical: 4, paddingHorizontal: Spacing.three },
  middle: { gap: Spacing.four },
  title: { fontSize: 60, lineHeight: 58, textAlign: 'left' },
  steps: { gap: Spacing.three },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 15, flexShrink: 1 },
  actions: { gap: Spacing.three },
  duoHint: { textAlign: 'center' },
  admin: { textAlign: 'center', opacity: 0.6, marginTop: Spacing.one },
});
