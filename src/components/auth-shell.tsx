import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/back-button';
import { Card } from '@/components/card';
import { Reveal } from '@/components/landing-parts';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

/** Cadre commun connexion / inscription : retour accueil, titre avec accent serif, carte verre. */
export function AuthShell({
  eyebrow,
  title,
  accent,
  tagline,
  children,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  tagline: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.wrap}>
          <View style={styles.top}>
            <View style={styles.leftGroup}>
              <BackButton />
            <Pressable onPress={() => router.replace('/welcome')} style={styles.brand}>
              <Image source={require('@/assets/images/icon.png')} style={styles.logo} contentFit="cover" />
              <ThemedText style={styles.brandText}>Padel Match</ThemedText>
            </Pressable>
            </View>
          </View>

          <Reveal style={styles.head}>
            <ThemedText type="eyebrow" style={{ color: theme.primary }}>
              {eyebrow}
            </ThemedText>
            <ThemedText type="title" style={styles.title}>
              {title}{' '}
              <ThemedText type="serif" style={{ color: theme.primary, fontSize: 56, lineHeight: 46 }}>
                {accent}
              </ThemedText>
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={{ fontSize: 16, lineHeight: 24 }}>
              {tagline}
            </ThemedText>
          </Reveal>

          <Reveal delay={120}>
            <Card style={styles.card}>{children}</Card>
          </Reveal>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 20 },
  wrap: { width: '100%', maxWidth: 440, gap: 28 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  leftGroup: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brandText: { fontSize: 17, fontWeight: '600', letterSpacing: -0.5 },
  head: { gap: 10 },
  title: { fontSize: 46, lineHeight: 46, letterSpacing: -2.5 },
  card: { gap: 14, padding: 22 },
});
