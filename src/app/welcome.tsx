import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeroVisual, Reveal } from '@/components/landing-parts';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STEPS = [
  { n: '01', title: 'Dis-nous qui tu es', text: 'Ton niveau (P25 → P1000), ta ville et les dates où tu es libre.' },
  { n: '02', title: 'On forme ton groupe', text: 'Des joueurs de ton niveau, dans ta région, réunis par 4.' },
  { n: '03', title: 'Vous jouez', text: 'Le chat s’ouvre : vous fixez l’horaire, puis réservez le terrain.' },
];

const LEVELS = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000'];

export default function Landing() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const scroller = useRef<ScrollView>(null);
  const anchors = useRef<Record<string, number>>({});

  const mark = (key: string) => (e: LayoutChangeEvent) => {
    anchors.current[key] = e.nativeEvent.layout.y;
  };
  const goTo = (key: string) => scroller.current?.scrollTo({ y: Math.max(0, (anchors.current[key] ?? 0) - 90), animated: true });

  const pad = wide ? 48 : 20;
  const goRegister = () => router.push('/register');
  const goLogin = () => router.push('/login');

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroller} showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
        <SafeAreaView style={[styles.page, { paddingHorizontal: pad }]}>
          {/* ───── NAV ───── */}
          <Reveal>
            <View style={styles.nav}>
              <View style={styles.brand}>
                <Image source={require('@/assets/images/icon.png')} style={styles.logo} contentFit="cover" />
                {/* Sur téléphone, le nom ne tient pas à côté des deux boutons : le logo suffit. */}
                {width >= 440 && <ThemedText style={styles.brandText}>Padel Match</ThemedText>}
              </View>
              {wide && (
                <View style={styles.navLinks}>
                  <Pressable onPress={() => goTo('how')}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Comment ça marche
                    </ThemedText>
                  </Pressable>
                  <Pressable onPress={() => goTo('features')}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Fonctionnalités
                    </ThemedText>
                  </Pressable>
                  <Pressable onPress={() => goTo('levels')}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Niveaux
                    </ThemedText>
                  </Pressable>
                </View>
              )}
              <View style={styles.navActions}>
                <Pressable onPress={goLogin} style={styles.navGhost}>
                  <ThemedText type="smallBold">Connexion</ThemedText>
                </Pressable>
                <Pressable onPress={goRegister} style={[styles.navCta, { backgroundColor: theme.primary }]}>
                  <ThemedText type="smallBold" style={{ color: theme.textOnPrimary }}>
                    S’inscrire
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          </Reveal>

          {/* ───── HERO ───── */}
          <View style={[styles.heroRow, wide && { flexDirection: 'row', alignItems: 'center', gap: 56 }]}>
            <View style={[styles.heroCopy, wide && { flex: 1.05 }]}>
              <Reveal delay={80}>
                <View style={styles.eyebrowRow}>
                  <View style={[styles.dot, { backgroundColor: theme.primary }]} />
                  <ThemedText type="eyebrow" themeColor="textSecondary">
                    Matchmaking de padel · Tunisie
                  </ThemedText>
                </View>
              </Reveal>
              <Reveal delay={160}>
                <ThemedText type="title" style={[styles.h1, { fontSize: wide ? 84 : 50, lineHeight: wide ? 82 : 49 }]}>
                  Trouve tes partenaires de{' '}
                  <ThemedText type="serif" style={{ color: theme.primary, fontSize: wide ? 96 : 57, lineHeight: wide ? 82 : 49 }}>
                    padel
                  </ThemedText>
                  , sans galérer.
                </ThemedText>
              </Reveal>
              <Reveal delay={260}>
                <ThemedText themeColor="textSecondary" style={[styles.lead, { fontSize: wide ? 19 : 17, lineHeight: wide ? 29 : 26 }]}>
                  Dis-nous ton niveau et tes dates. On forme des groupes de 4 joueurs de ton niveau et on ouvre le chat :
                  il ne reste qu’à réserver le terrain.
                </ThemedText>
              </Reveal>
              <Reveal delay={360}>
                <View style={[styles.ctaRow, !wide && { flexDirection: 'column', alignItems: 'stretch' }]}>
                  <PrimaryButton label="Commencer gratuitement" arrow onPress={goRegister} />
                  <PrimaryButton label="J’ai déjà un compte" variant="outline" onPress={goLogin} />
                </View>
              </Reveal>
              <Reveal delay={440}>
                <View style={styles.proof}>
                  {['Groupes de 4', 'Chat intégré', 'Niveaux P25 → P1000'].map((t) => (
                    <View key={t} style={styles.proofItem}>
                      <ThemedText style={{ color: theme.primary, fontSize: 14 }}>✓</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </Reveal>
            </View>

            <Reveal delay={300} style={wide ? { flex: 1, minWidth: 0 } : { marginTop: 36 }}>
              <HeroVisual wide={wide} />
            </Reveal>
          </View>

          {/* ───── COMMENT ÇA MARCHE ───── */}
          <View onLayout={mark('how')} style={styles.section}>
            <ThemedText type="eyebrow" themeColor="textSecondary">
              Comment ça marche
            </ThemedText>
            <ThemedText type="subtitle" style={[styles.h2, { fontSize: wide ? 52 : 36, lineHeight: wide ? 54 : 38 }]}>
              Trois étapes, <ThemedText type="serif" style={{ color: theme.primary, fontSize: wide ? 58 : 40 }}>zéro prise de tête</ThemedText>
            </ThemedText>
            <View style={[styles.grid, wide && { flexDirection: 'row' }]}>
              {STEPS.map((s) => (
                <View key={s.n} style={[styles.stepCard, wide && { flex: 1 }]}>
                  <ThemedText type="eyebrow" style={{ color: theme.primary }}>
                    {s.n}
                  </ThemedText>
                  <ThemedText style={styles.cardTitle}>{s.title}</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    {s.text}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>

          {/* ───── BENTO ───── */}
          <View onLayout={mark('features')} style={styles.section}>
            <ThemedText type="eyebrow" themeColor="textSecondary">
              Fonctionnalités
            </ThemedText>
            <ThemedText type="subtitle" style={[styles.h2, { fontSize: wide ? 52 : 36, lineHeight: wide ? 54 : 38 }]}>
              Tout pour jouer, <ThemedText type="serif" style={{ color: theme.primary, fontSize: wide ? 58 : 40 }}>rien de superflu</ThemedText>
            </ThemedText>

            <View style={[styles.bento, wide && { flexDirection: 'row' }]}>
              <View style={[styles.col, wide && { flex: 1.4 }]}>
                <LinearGradient
                  colors={['rgba(255,138,61,0.16)', 'rgba(255,138,61,0.02)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.bentoCard, { borderColor: 'rgba(255,138,61,0.25)', minHeight: wide ? 260 : 220 }]}
                >
                  <ThemedText style={styles.bentoIcon}>🎯</ThemedText>
                  <ThemedText style={styles.cardTitle}>Matching par niveau et par région</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    Un groupe par date où tu es disponible. Fini les parties déséquilibrées : on te met avec des joueurs de
                    ton niveau, près de chez toi.
                  </ThemedText>
                </LinearGradient>
                <View style={[styles.bentoCard, { minHeight: 170 }]}>
                  <ThemedText style={styles.bentoIcon}>👥</ThemedText>
                  <ThemedText style={styles.cardTitle}>Joue en binôme</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    Tu as déjà un partenaire ? Inscrivez-vous en duo, on trouve les deux autres.
                  </ThemedText>
                </View>
              </View>
              <View style={[styles.col, wide && { flex: 1 }]}>
                <View style={[styles.bentoCard, { minHeight: 170 }]}>
                  <ThemedText style={styles.bentoIcon}>💬</ThemedText>
                  <ThemedText style={styles.cardTitle}>Chat de groupe</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    Proposez un horaire, validez-le, confirmez la réservation du terrain. Tout au même endroit.
                  </ThemedText>
                </View>
                <View style={[styles.bentoCard, { minHeight: 170 }]}>
                  <ThemedText style={styles.bentoIcon}>🔖</ThemedText>
                  <ThemedText style={styles.cardTitle}>Joueurs enregistrés</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    Gardez les bons partenaires de côté et écrivez-leur en privé.
                  </ThemedText>
                </View>
                <View style={[styles.bentoCard, { minHeight: 170 }]}>
                  <ThemedText style={styles.bentoIcon}>🛡️</ThemedText>
                  <ThemedText style={styles.cardTitle}>Communauté sûre</ThemedText>
                  <ThemedText themeColor="textSecondary" style={styles.cardText}>
                    Signalement de joueurs et modération pour garder un jeu fair-play.
                  </ThemedText>
                </View>
              </View>
            </View>
          </View>

          {/* ───── NIVEAUX ───── */}
          <View onLayout={mark('levels')} style={styles.section}>
            <ThemedText type="eyebrow" themeColor="textSecondary">
              Niveaux
            </ThemedText>
            <ThemedText type="subtitle" style={[styles.h2, { fontSize: wide ? 52 : 36, lineHeight: wide ? 54 : 38 }]}>
              Un questionnaire, <ThemedText type="serif" style={{ color: theme.primary, fontSize: wide ? 58 : 40 }}>ton vrai niveau</ThemedText>
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={[styles.lead, { marginTop: 8 }]}>
              Quelques questions sur ton service, ton filet, ta bandeja… et on place ton niveau, du débutant au
              compétiteur.
            </ThemedText>
            <View style={styles.levelRow}>
              {LEVELS.map((l, i) => (
                <View
                  key={l}
                  style={[
                    styles.levelPill,
                    {
                      borderColor: `rgba(255,138,61,${0.15 + i * 0.12})`,
                      backgroundColor: `rgba(255,138,61,${0.02 + i * 0.03})`,
                    },
                  ]}
                >
                  <ThemedText style={{ fontSize: wide ? 28 : 22, fontWeight: '500', letterSpacing: -1 }}>{l}</ThemedText>
                </View>
              ))}
            </View>
          </View>

          {/* ───── CTA FINAL ───── */}
          <View style={styles.section}>
            <LinearGradient
              colors={['#FF8A3D', '#FF6A2B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.finalCta, { padding: wide ? 64 : 28 }]}
            >
              <ThemedText
                type="title"
                style={{ color: theme.textOnPrimary, fontSize: wide ? 68 : 42, lineHeight: wide ? 68 : 42, textAlign: 'center' }}
              >
                Ton prochain match{' '}
                <ThemedText type="serif" style={{ color: theme.textOnPrimary, fontSize: wide ? 76 : 48 }}>
                  t’attend.
                </ThemedText>
              </ThemedText>
              <ThemedText style={{ color: 'rgba(10,18,0,0.7)', textAlign: 'center', fontSize: 17, lineHeight: 25, maxWidth: 520 }}>
                Crée ton profil en 2 minutes et rejoins ton premier groupe de padel.
              </ThemedText>
              <Pressable onPress={goRegister} style={styles.finalBtn}>
                <ThemedText type="smallBold" style={{ color: '#fff', fontSize: 16 }}>
                  Créer mon compte
                </ThemedText>
                <ThemedText style={{ color: theme.primary, fontSize: 16 }}>→</ThemedText>
              </Pressable>
            </LinearGradient>
          </View>

          {/* ───── FOOTER ───── */}
          <View style={[styles.footer, !wide && { flexDirection: 'column', gap: 12 }]}>
            <View style={styles.brand}>
              <Image source={require('@/assets/images/icon.png')} style={[styles.logo, { width: 26, height: 26, borderRadius: 7 }]} />
              <ThemedText type="small" themeColor="textSecondary">
                © 2026 Padel Match
              </ThemedText>
            </View>
            <Pressable onPress={() => router.push('/admin-login')}>
              <ThemedText type="small" themeColor="textSecondary" style={{ opacity: 0.6 }}>
                Espace administration
              </ThemedText>
            </Pressable>
          </View>
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1240, paddingBottom: 24 },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: 'rgba(17,33,63,0.6)',
    ...Platform.select({ web: { backdropFilter: 'blur(16px)' } as object, default: {} }),
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  brandText: { fontSize: 17, fontWeight: '600', letterSpacing: -0.5 },
  navLinks: { flexDirection: 'row', gap: 32 },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navGhost: { paddingVertical: 10, paddingHorizontal: 14 },
  navCta: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999 },
  heroRow: { marginTop: 56 },
  heroCopy: { gap: 22 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  h1: { letterSpacing: -3 },
  lead: { maxWidth: 560 },
  ctaRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 4 },
  proof: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 6 },
  proofItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { marginTop: 110, gap: 14 },
  h2: { letterSpacing: -2 },
  grid: { gap: 14, marginTop: 22 },
  stepCard: {
    gap: 10,
    padding: 26,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  cardTitle: { fontSize: 22, lineHeight: 27, fontWeight: '500', letterSpacing: -0.8 },
  cardText: { fontSize: 15, lineHeight: 23 },
  bento: { gap: 14, marginTop: 22 },
  col: { gap: 14 },
  bentoCard: {
    gap: 10,
    padding: 26,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
    justifyContent: 'flex-end',
  },
  bentoIcon: { fontSize: 28, lineHeight: 34 },
  levelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 20 },
  levelPill: { paddingVertical: 16, paddingHorizontal: 28, borderRadius: 999, borderWidth: 1 },
  finalCta: { borderRadius: 36, alignItems: 'center', gap: 22 },
  finalBtn: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: '#0A1630',
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 999,
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 80,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: Glass.line,
  },
});
