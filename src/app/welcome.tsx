import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { COURT_FIT, HeroCards, PadelCourt3D, courtGeometry, type CourtPose } from '@/components/landing-parts';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { createWheelGesture } from '@/lib/wheel-gesture';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';

const STEPS = [
  { n: '1', title: 'Tu t’inscris', text: 'Ton niveau (un petit questionnaire), ta région, tes jours et tes horaires libres.' },
  { n: '2', title: 'On te met dans un groupe', text: 'Quatre joueurs du même niveau et de la même région, libres au même horaire.' },
  { n: '3', title: 'Vous vous arrangez', text: 'Le chat s’ouvre, l’heure est déjà fixée : il ne reste qu’à réserver le terrain.' },
];

const FEATURES = [
  { title: 'Un groupe par horaire', text: 'Tu coches tes jours et tes heures libres. Le premier groupe complet fixe ton match du jour.' },
  { title: 'En binôme si tu veux', text: 'Tu as déjà un partenaire ? Inscrivez-vous ensemble, on cherche les deux autres.' },
  { title: 'Un chat par groupe', text: 'Pour vous organiser et confirmer que le terrain est réservé.' },
  { title: 'Tes joueurs favoris', text: 'Tu gardes ceux avec qui ça a bien marché et tu peux leur écrire en privé.' },
  { title: 'Un joueur pose problème ?', text: 'Tu peux le signaler : quelqu’un de l’équipe regarde ; ou le bloquer : vous ne pouvez plus communiquer ensemble.' },
];

const LEVELS = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000'];
const SCENES = ['Accueil', 'Comment ça marche', 'Dans l’appli', 'Ton niveau', 'On y va'];
const N = SCENES.length;
const SCENE_FOR_LINK: Record<string, number> = { how: 1, features: 2, levels: 3 };

/**
 * Bloc qui apparaît quand sa scène devient active : il monte, se précise (flou → net) et s'allume,
 * avec un décalage selon `order` pour que les lignes arrivent l'une après l'autre.
 */
function Enter({ active, order = 0, children, style }: { active: boolean; order?: number; children: ReactNode; style?: ViewStyle }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (active) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 950, delay: 480 + order * 120, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      return;
    }
    const id = setTimeout(() => v.setValue(0), 1400);
    return () => clearTimeout(id);
  }, [active, order, v]);
  const blur = Platform.OS === 'web' ? { filter: v.interpolate({ inputRange: [0, 1], outputRange: ['blur(14px)', 'blur(0px)'] }) } : null;
  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [46, 0] }) }] },
        blur as object,
      ]}
    >
      {children}
    </Animated.View>
  );
}

export default function Landing() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const wide = width >= 960;
  const pad = wide ? 56 : 22;
  const goRegister = () => router.push('/register');
  const goLogin = () => router.push('/login');
  // Déjà connecté : les boutons mènent à l'appli au lieu de proposer de s'inscrire.
  const { user } = useAuth();
  const goApp = () => router.push('/start');
  const appLabel = user?.isAdmin ? 'Administration' : 'Mes groupes';

  // ───── Scène active : une valeur animée t (0..N-1) pilote caméra, fondus et décalages ─────
  const initial = useMemo(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return 0;
    const q = Number(new URLSearchParams(window.location.search).get('scene'));
    return Number.isInteger(q) && q >= 0 && q < N ? q : 0;
  }, []);
  const [index, setIndex] = useState(initial);
  const t = useRef(new Animated.Value(initial)).current;
  const indexRef = useRef(initial);
  const lastChange = useRef(0);

  const go = (target: number) => {
    const n = Math.max(0, Math.min(N - 1, target));
    if (n === indexRef.current) return;
    // Pas de verrou pendant toute l'animation : un nouveau geste reprend la caméra là où elle en est.
    // Seul un court délai évite d'enchaîner dix scènes d'un coup avec la roulette lancée ou une flèche tenue.
    const now = Date.now();
    if (now - lastChange.current < 450) return;
    lastChange.current = now;
    const dist = Math.abs(n - indexRef.current);
    indexRef.current = n;
    setIndex(n);
    Animated.timing(t, { toValue: n, duration: 1250 + 180 * (dist - 1), easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();
  };
  const goRef = useRef(go);
  goRef.current = go;

  // Molette / clavier (web) : un geste = une scène.
  // Seulement tant que l'accueil est l'écran affiché : la pile de navigation garde les écrans
  // précédents en vie, et sans ça l'écouteur bloquerait la molette sur toutes les autres pages.
  useFocusEffect(
    useCallback(() => {
    if (Platform.OS !== 'web') return;
    const gesture = createWheelGesture();
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = gesture(e, Date.now(), window.innerHeight);
      if (step !== 0) goRef.current(indexRef.current + step);
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) goRef.current(indexRef.current + 1);
      else if (['ArrowUp', 'PageUp'].includes(e.key)) goRef.current(indexRef.current - 1);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
    }, []),
  );

  // Glisser du doigt (téléphone).
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 14 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderRelease: (_, g) => {
          if (g.dy < -40) goRef.current(indexRef.current + 1);
          else if (g.dy > 40) goRef.current(indexRef.current - 1);
        },
      }),
    [],
  );

  // ───── Terrain 3D : une pose de caméra par scène ─────
  const stageW = wide ? Math.round(width * 0.64) : width;
  // Téléphone : le terrain occupe le bas de l'écran, le texte reste au-dessus, sans jamais se chevaucher.
  const short = !wide && height < 700; // petit téléphone : on resserre tout
  const stageH = wide ? height : Math.min(460, Math.round(height * (short ? 0.4 : 0.46)));
  const cw = courtGeometry(stageW, stageH, COURT_FIT).cw;
  const stageCenterX = wide ? width - stageW / 2 : width / 2;
  const toX = (screenX: number) => screenX - stageCenterX; // décalage pour recentrer le terrain à screenX
  const broadcastScale = Math.min(1.2, (width * 0.98) / (2.15 * cw));
  const poses: CourtPose[] = [
    { tx: 0, ty: 0, rx: 52, rz: 0, s: 1 },
    { tx: toX(wide ? width * 0.3 : width * 0.5), ty: wide ? 10 : -10, rx: 58, rz: -32, s: wide ? 1.05 : 0.85 },
    { tx: toX(width * 0.5), ty: wide ? -20 : -40, rx: 54, rz: 90, s: broadcastScale },
    { tx: 0, ty: wide ? 30 : 10, rx: 66, rz: 10, s: wide ? 2.2 : 1.1 },
    { tx: toX(width * 0.5), ty: wide ? -10 : -30, rx: 34, rz: 180, s: wide ? 0.85 : 0.75 },
  ];

  const mono = { fontFamily: Fonts.mono, textTransform: 'uppercase' as const, letterSpacing: 1.6 };
  const h1 = wide ? 80 : height < 700 ? 34 : 40;
  const h2 = wide ? 70 : short ? 30 : 38;
  const titleStyle = (size: number) => ({
    fontSize: size,
    lineHeight: size * 0.98,
    letterSpacing: wide ? -3 : -1.8,
    fontWeight: '300' as const,
    textTransform: 'uppercase' as const,
  });

  // Calque d'une scène : fondu + léger décalage selon la distance à la scène courante.
  const layer = (i: number): Animated.WithAnimatedObject<ViewStyle> => ({
    opacity: t.interpolate({ inputRange: [i - 0.55, i, i + 0.55], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
    transform: [{ translateY: t.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [60, 0, -60], extrapolate: 'clamp' }) }],
  });
  const veil = (colors: [string, string, string], start: { x: number; y: number }, end: { x: number; y: number }, locs: [number, number, number]) => (
    <LinearGradient colors={colors} locations={locs} start={start} end={end} style={StyleSheet.absoluteFill} pointerEvents="none" />
  );
  const dark = 'rgba(6,14,34,0.94)';
  const mid = 'rgba(6,14,34,0.7)';
  const none = 'rgba(6,14,34,0)';
  const sceneBox = [styles.sceneBox, { paddingHorizontal: pad, paddingTop: wide ? 110 : 96, paddingBottom: wide ? 90 : 84 }];

  return (
    <View style={styles.root} {...pan.panHandlers}>
      <LinearGradient colors={['#060E22', '#0E2149', '#1B3A73']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={[styles.glow, wide ? { right: -120, bottom: -160 } : { left: -60, bottom: -140 }]} />
      <View style={[styles.glowCore, wide ? { right: 60, bottom: -60 } : { left: 60, bottom: -40 }]} />

      {/* Terrain 3D persistant : la caméra tourne autour à chaque scène. */}
      <View pointerEvents="none" style={[styles.stage, { width: stageW, height: stageH }, wide ? { right: 0, top: 0 } : { left: 0, bottom: 0 }]}>
        <PadelCourt3D width={stageW} height={stageH} fit={COURT_FIT} t={t} poses={poses} />
      </View>
      {/* Cartes-balles : seulement sur la scène d'accueil. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.stage,
          { width: stageW, height: stageH, opacity: t.interpolate({ inputRange: [0, 0.45], outputRange: [1, 0], extrapolate: 'clamp' }) },
          wide ? { right: 0, top: 0 } : { left: 0, bottom: 0 },
        ]}
      >
        <HeroCards width={stageW} height={stageH} compact={!wide} />
      </Animated.View>

      {/* ───── 00 · ACCUEIL ───── */}
      <Animated.View style={[styles.layer, layer(0)]} pointerEvents={index === 0 ? 'auto' : 'none'}>
        {veil([dark, mid, none], { x: 0, y: 0 }, wide ? { x: 1, y: 0 } : { x: 0, y: 1 }, wide ? [0, 0.4, 0.62] : [0, 0.42, 0.62])}
        <View style={[sceneBox, { justifyContent: wide ? 'center' : 'flex-start', paddingTop: wide ? 110 : 100 }]}>
          <View style={{ maxWidth: wide ? 780 : undefined, gap: wide ? 22 : 18 }}>
            <Enter active={index === 0} order={0}>
              <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12 }]}>Padel en Tunisie</ThemedText>
            </Enter>
            <View>
              {['Fini de chercher', 'un quatrième'].map((line, k) => (
                <Enter key={line} active={index === 0} order={1 + k}>
                  <ThemedText style={titleStyle(h1)}>{line}</ThemedText>
                </Enter>
              ))}
              <Enter active={index === 0} order={3}>
                <ThemedText style={[titleStyle(h1), { color: theme.primary }]}>joueur.</ThemedText>
              </Enter>
            </View>
            {/* Sur téléphone, on garde l'essentiel : le titre et les deux boutons. */}
            {wide && (
              <Enter active={index === 0} order={4}>
                <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12 }]}>Le padel, ça se joue à quatre.</ThemedText>
              </Enter>
            )}
            {wide && (
              <Enter active={index === 0} order={5}>
                <ThemedText themeColor="textSecondary" style={{ maxWidth: 540, fontSize: 17, lineHeight: 27 }}>
                  Tu nous donnes ton niveau et les horaires où tu peux jouer. On te met avec trois joueurs de ton niveau, dans ta région, libres à la même heure. Il ne reste qu’à réserver le terrain.
                </ThemedText>
              </Enter>
            )}
            <Enter active={index === 0} order={6}>
              <View style={[styles.ctaRow, !wide && { flexWrap: 'nowrap' }]}>
                {user ? (
                  <PrimaryButton label={appLabel} arrow onPress={goApp} style={wide ? undefined : { flex: 1 }} />
                ) : (
                  <>
                    <PrimaryButton label={wide ? 'Créer mon compte' : 'S’inscrire'} arrow={wide} onPress={goRegister} style={wide ? undefined : { flex: 1 }} />
                    <PrimaryButton label="Me connecter" variant="outline" onPress={goLogin} style={wide ? undefined : { flex: 1 }} />
                  </>
                )}
              </View>
            </Enter>
          </View>
        </View>
      </Animated.View>

      {/* ───── 01 · COMMENT ÇA MARCHE (titre à droite) ───── */}
      <Animated.View style={[styles.layer, layer(1)]} pointerEvents={index === 1 ? 'auto' : 'none'}>
        {veil([none, mid, dark], { x: 0, y: 0 }, wide ? { x: 1, y: 0 } : { x: 0, y: 1 }, wide ? [0.3, 0.55, 1] : [0, 0.45, 1])}
        <View style={[sceneBox, { justifyContent: wide ? 'center' : 'flex-start', alignItems: wide ? 'flex-end' : 'flex-start', paddingTop: wide ? 110 : 100 }]}>
          <View style={{ maxWidth: wide ? 760 : undefined, gap: wide ? 28 : 20, alignItems: wide ? 'flex-end' : 'flex-start' }}>
            <Enter active={index === 1} order={0}>
              <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12 }]}>Comment ça marche</ThemedText>
            </Enter>
            <View style={{ alignItems: wide ? 'flex-end' : 'flex-start' }}>
              {['Comment ça', 'se passe,'].map((line, k) => (
                <Enter key={line} active={index === 1} order={1 + k}>
                  <ThemedText style={[titleStyle(h2), wide && { textAlign: 'right' }]}>{line}</ThemedText>
                </Enter>
              ))}
              <Enter active={index === 1} order={3}>
                <ThemedText style={[titleStyle(h2), { color: theme.primary }, wide && { textAlign: 'right' }]}>concrètement.</ThemedText>
              </Enter>
            </View>
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 28 : 10 }}>
              {STEPS.map((s, k) => (
                <Enter key={s.n} active={index === 1} order={4 + k} style={wide ? { width: 220 } : undefined}>
                  <View style={[styles.stepRow, wide && { alignItems: 'flex-end' }]}>
                    <ThemedText style={[mono, { fontSize: 12, color: theme.primary }]}>{s.n}</ThemedText>
                    <ThemedText style={{ fontSize: wide ? 22 : 18, lineHeight: wide ? 26 : 22, fontWeight: '400', letterSpacing: -0.6, textAlign: wide ? 'right' : 'left' }}>
                      {s.title}
                    </ThemedText>
                    {wide && (
                      <ThemedText themeColor="textSecondary" style={{ fontSize: 14, lineHeight: 21, textAlign: 'right' }}>
                        {s.text}
                      </ThemedText>
                    )}
                  </View>
                </Enter>
              ))}
            </View>
          </View>
        </View>
      </Animated.View>

      {/* ───── 02 · FONCTIONNALITÉS (titre en bas à gauche) ───── */}
      <Animated.View style={[styles.layer, layer(2)]} pointerEvents={index === 2 ? 'auto' : 'none'}>
        {veil([none, mid, dark], { x: 0, y: 0 }, { x: 0, y: 1 }, [0.15, 0.55, 1])}
        <View style={[sceneBox, { justifyContent: wide ? 'flex-end' : 'flex-start', gap: wide ? 34 : 18, paddingTop: wide ? 110 : 100 }]}>
          <View>
            <Enter active={index === 2} order={0}>
              <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12, marginBottom: 14 }]}>Dans l’appli</ThemedText>
            </Enter>
            <Enter active={index === 2} order={1}>
              <ThemedText style={titleStyle(h2)}>Ce qu’il y a</ThemedText>
            </Enter>
            <Enter active={index === 2} order={2}>
              <ThemedText style={[titleStyle(h2), { color: theme.primary }]}>dans l’appli.</ThemedText>
            </Enter>
          </View>
          <View style={[styles.featureWrap, wide ? { flexDirection: 'row', gap: 34 } : { gap: short ? 4 : 10 }]}>
            {FEATURES.map((f, k) => (
              <Enter key={f.title} active={index === 2} order={3 + k} style={wide ? { flex: 1 } : undefined}>
                <View style={[styles.featureCard, wide ? { minHeight: 140 } : { paddingTop: short ? 7 : 10, paddingBottom: 0 }]}>
                  <View style={{ gap: 6 }}>
                    <ThemedText style={{ fontSize: wide ? 17 : 15, lineHeight: wide ? 21 : 19, fontWeight: '500', letterSpacing: -0.4 }}>{f.title}</ThemedText>
                    {wide && (
                      <ThemedText themeColor="textSecondary" style={{ fontSize: 13, lineHeight: 19 }}>
                        {f.text}
                      </ThemedText>
                    )}
                  </View>
                </View>
              </Enter>
            ))}
          </View>
        </View>
      </Animated.View>

      {/* ───── 03 · NIVEAUX (titre à gauche, gros plan sur le filet) ───── */}
      <Animated.View style={[styles.layer, layer(3)]} pointerEvents={index === 3 ? 'auto' : 'none'}>
        {veil([dark, mid, none], { x: 0, y: 0 }, wide ? { x: 1, y: 0 } : { x: 0, y: 1 }, wide ? [0, 0.42, 0.7] : [0, 0.55, 0.85])}
        <View style={[sceneBox, { justifyContent: wide ? 'center' : 'flex-start', paddingTop: wide ? 110 : 100 }]}>
          <View style={{ maxWidth: wide ? 820 : undefined, gap: wide ? 24 : 18 }}>
            <Enter active={index === 3} order={0}>
              <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12 }]}>Ton niveau</ThemedText>
            </Enter>
            <View>
              <Enter active={index === 3} order={1}>
                <ThemedText style={titleStyle(h2)}>Ton niveau,</ThemedText>
              </Enter>
              <Enter active={index === 3} order={2}>
                <ThemedText style={[titleStyle(h2), { color: theme.primary }]}>sans te mentir.</ThemedText>
              </Enter>
            </View>
            {!short && (
              <Enter active={index === 3} order={3}>
                <ThemedText themeColor="textSecondary" style={{ maxWidth: 520, fontSize: wide ? 17 : 15, lineHeight: wide ? 27 : 23 }}>
                  Quelques questions sur ton service, ton jeu au filet, la bandeja, la vitre… Réponds honnêtement : c’est ce qui évite les parties à sens unique.
                </ThemedText>
              </Enter>
            )}
            <View style={styles.levelRow}>
              {LEVELS.map((l, i) => (
                <Enter key={l} active={index === 3} order={4 + i * 0.6}>
                  <View
                    style={[
                      styles.levelPill,
                      {
                        borderColor: `rgba(255,138,61,${0.25 + i * 0.12})`,
                        backgroundColor: `rgba(255,138,61,${0.04 + i * 0.035})`,
                        paddingVertical: wide ? 14 : 10,
                        paddingHorizontal: wide ? 26 : 16,
                      },
                    ]}
                  >
                    <ThemedText style={{ fontSize: wide ? 26 : 18, fontWeight: '300', letterSpacing: -1 }}>{l}</ThemedText>
                  </View>
                </Enter>
              ))}
            </View>
          </View>
        </View>
      </Animated.View>

      {/* ───── 04 · REJOINS-NOUS (centré) ───── */}
      <Animated.View style={[styles.layer, layer(4)]} pointerEvents={index === 4 ? 'auto' : 'none'}>
        <LinearGradient colors={['rgba(6,14,34,0.72)', 'rgba(6,14,34,0.62)', 'rgba(6,14,34,0.85)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={[sceneBox, { justifyContent: 'center', alignItems: 'center' }, !wide && { paddingBottom: Math.round(stageH * 0.7) }]}>
          <View style={{ alignItems: 'center', gap: wide ? 26 : 20, maxWidth: 860 }}>
            <Enter active={index === 4} order={0}>
              <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 12 }]}>Alors ?</ThemedText>
            </Enter>
            <View style={{ alignItems: 'center' }}>
              <Enter active={index === 4} order={1}>
                <ThemedText style={[titleStyle(wide ? 84 : width < 380 ? 34 : 42), { textAlign: 'center' }]}>On se retrouve</ThemedText>
              </Enter>
              <Enter active={index === 4} order={2}>
                <ThemedText style={[titleStyle(wide ? 84 : width < 380 ? 34 : 42), { textAlign: 'center', color: theme.primary }]}>sur le terrain ?</ThemedText>
              </Enter>
            </View>
            <Enter active={index === 4} order={3}>
              <ThemedText themeColor="textSecondary" style={{ textAlign: 'center', maxWidth: 480, fontSize: wide ? 17 : 15, lineHeight: wide ? 27 : 23 }}>
                Ça prend deux minutes : ton niveau, ta région, tes horaires.
              </ThemedText>
            </Enter>
            <Enter active={index === 4} order={4}>
              <PrimaryButton label={user ? appLabel : 'Créer mon compte'} arrow onPress={user ? goApp : goRegister} />
            </Enter>
          </View>
        </View>
        <View style={[styles.footer, { paddingHorizontal: pad }]}>
          <Pressable onPress={() => router.push('/admin-login')}>
            <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 11, opacity: 0.7 }]}>Espace administration</ThemedText>
          </Pressable>
        </View>
      </Animated.View>

      {/* ───── NAV (toujours visible) ───── */}
      <SafeAreaView edges={['top']} style={styles.navWrap} pointerEvents="box-none">
        <View style={[styles.nav, { paddingHorizontal: pad }]}>
          <Pressable onPress={() => go(0)} style={styles.brand}>
            <Image source={require('@/assets/images/icon.png')} style={styles.logo} contentFit="cover" />
            {width >= 440 && <ThemedText style={[mono, { fontSize: 13, fontWeight: '600' }]}>Padel Match</ThemedText>}
          </Pressable>
          {wide && (
            <View style={styles.navLinks}>
              {[
                ['how', 'Comment ça marche'],
                ['features', 'Dans l’appli'],
                ['levels', 'Ton niveau'],
              ].map(([k, label]) => {
                const active = index === SCENE_FOR_LINK[k];
                return (
                  <Pressable key={k} onPress={() => go(SCENE_FOR_LINK[k])} style={styles.navLink}>
                    <ThemedText themeColor={active ? 'text' : 'textSecondary'} style={[mono, { fontSize: 12 }]}>{label}</ThemedText>
                    <View style={[styles.navUnderline, { opacity: active ? 1 : 0, backgroundColor: theme.primary }]} />
                  </Pressable>
                );
              })}
            </View>
          )}
          <View style={styles.navActions}>
            {!user && (
              <Pressable onPress={goLogin} style={styles.navGhost}>
                <ThemedText style={[mono, { fontSize: 12 }]}>Connexion</ThemedText>
              </Pressable>
            )}
            <Pressable onPress={user ? goApp : goRegister} style={styles.navCta}>
              <ThemedText style={[mono, { fontSize: 12 }]}>{user ? appLabel : 'S’inscrire'}</ThemedText>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      {/* ───── Repères : points de progression + compteur ───── */}
      <View style={[styles.dots, { right: 28, display: wide ? 'flex' : 'none' }]} pointerEvents="box-none">
        {SCENES.map((name, i) => (
          <Pressable key={name} onPress={() => go(i)} hitSlop={10} style={styles.dotHit}>
            <View style={[styles.dot, { width: i === index ? 34 : 14, backgroundColor: i === index ? theme.primary : 'rgba(255,255,255,0.35)' }]} />
          </Pressable>
        ))}
      </View>
      <View style={[styles.counter, { left: pad, display: wide ? 'flex' : 'none' }]} pointerEvents="none">
        <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 11 }]}>{SCENES[index]}</ThemedText>
      </View>
      {index < N - 1 && wide && (
        <Pressable onPress={() => go(index + 1)} style={[styles.hint, { right: wide ? 70 : undefined, alignSelf: wide ? undefined : 'center' }]}>
          <ThemedText themeColor="textSecondary" style={[mono, { fontSize: 11 }]}>{Platform.OS === 'web' && wide ? 'Défile' : 'Glisse'} ↓</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', backgroundColor: '#081329' },
  stage: { position: 'absolute' },
  glow: { position: 'absolute', width: 620, height: 620, borderRadius: 310, backgroundColor: 'rgba(255,138,61,0.06)' },
  glowCore: { position: 'absolute', width: 340, height: 340, borderRadius: 170, backgroundColor: 'rgba(255,138,61,0.07)' },
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  sceneBox: { flex: 1, width: '100%', maxWidth: 1360, alignSelf: 'center' },
  ctaRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 4 },
  navWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  nav: { width: '100%', maxWidth: 1360, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingVertical: 10 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32, borderRadius: 9 },
  navLinks: { flexDirection: 'row', gap: 34 },
  navLink: { paddingVertical: 6, gap: 5, alignItems: 'center' },
  navUnderline: { height: 2, width: '100%', borderRadius: 1 },
  navActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navGhost: { paddingVertical: 10, paddingHorizontal: 14 },
  navCta: { paddingVertical: 9, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)' },
  stepRow: { gap: 8 },
  featureWrap: { width: '100%' },
  featureCard: { gap: 10, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.28)' },
  levelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  levelPill: { borderRadius: 999, borderWidth: 1 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 22, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  dots: { position: 'absolute', top: '50%', marginTop: -50, alignItems: 'flex-end', gap: 2 },
  dotHit: { paddingVertical: 8 },
  dot: { height: 2, borderRadius: 1 },
  counter: { position: 'absolute', bottom: 28, gap: 4 },
  hint: { position: 'absolute', bottom: 24, paddingVertical: 6, paddingHorizontal: 10 },
});
