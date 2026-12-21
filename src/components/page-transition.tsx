import { usePathname } from 'expo-router';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';

/** Nom affiché en grand pendant la transition. */
const TITLES: Record<string, string> = {
  '/welcome': 'Accueil',
  '/login': 'Connexion',
  '/register': 'Inscription',
  '/verify-email': 'Confirme ton email',
  '/admin-login': 'Administration',
  '/forgot-password': 'Mot de passe oublié',
  '/reset-password': 'Réinitialisation',
  '/new-password': 'Nouveau mot de passe',
  '/region': 'Ta région',
  '/profile': 'Mon profil',
  '/account': 'Mon compte',
  '/admin': 'Administration',
  '/admin-groups': 'Les groupes',
  '/admin-history': 'Le bilan',
  '/admin-players': 'Les joueurs',
  '/admin-banned': 'Joueurs bannis',
  '/admin-reports': 'Signalements',
  '/availability': 'Disponibilités',
  '/duo': 'Binôme',
  '/matching': 'Ton groupe',
  '/saved-players': 'Joueurs enregistrés',
  '/blocked-players': 'Joueurs bloqués',
  '/search-player': 'Chercher un joueur',
  '/messages': 'Messages',
};

function titleFor(path: string) {
  if (TITLES[path]) return TITLES[path];
  if (path.startsWith('/chat/')) return 'Le groupe';
  if (path.startsWith('/dm/')) return 'Discussion privée';
  return 'Padel Match';
}

/**
 * Huit styles de transition. Chaque page a le sien (voir VARIANTS), pour que deux pages voisines
 * ne se ressemblent pas.
 *  - curtain     : six vitres qui se lèvent, de gauche à droite
 *  - curtainDown : six vitres qui tombent, de droite à gauche
 *  - shutters    : six vitres, une sur deux monte, une sur deux descend
 *  - blinds      : stores horizontaux qui filent en sens alternés
 *  - doors       : deux portes qui s'ouvrent au centre
 *  - swipe       : un balayage bleu suivi d'un balayage orange
 *  - mosaic      : une mosaïque de carreaux qui rétrécissent depuis le centre
 *  - iris        : un cercle qui s'ouvre depuis le centre (web)
 */
type Variant = 'curtain' | 'curtainDown' | 'shutters' | 'blinds' | 'doors' | 'swipe' | 'mosaic' | 'iris';

const VARIANTS: Record<string, Variant> = {
  '/welcome': 'iris',
  '/login': 'doors',
  '/register': 'iris',
  '/verify-email': 'swipe',
  '/admin-login': 'shutters',
  '/forgot-password': 'swipe',
  '/reset-password': 'blinds',
  '/new-password': 'mosaic',
  '/region': 'curtainDown',
  '/profile': 'curtainDown',
  '/account': 'swipe',
  '/admin': 'curtain',
  '/admin-groups': 'blinds',
  '/admin-history': 'blinds',
  '/admin-players': 'doors',
  '/admin-banned': 'mosaic',
  '/admin-reports': 'shutters',
  '/availability': 'doors',
  '/duo': 'iris',
  '/matching': 'curtain',
  '/saved-players': 'mosaic',
  '/blocked-players': 'doors',
  '/search-player': 'shutters',
  '/messages': 'blinds',
};

function variantFor(path: string): Variant {
  if (VARIANTS[path]) return VARIANTS[path];
  if (path.startsWith('/chat/')) return 'swipe';
  if (path.startsWith('/dm/')) return 'curtainDown';
  return 'curtain';
}

const NAVY = '#060E22';
const NAVY2 = '#0B1B3A';
const ORANGE = '#FF8A3D';
const PANES = 6;
const DURATION = 1500;
const OPEN = 0.44; // à partir de là, le rideau s'ouvre

const ease = Easing.inOut(Easing.cubic);
/** Valeur `from` jusqu'à l'instant a, puis glisse vers `to` à l'instant b. */
function seg(p: Animated.Value, a: number, b: number, from: number, to: number) {
  return p.interpolate({ inputRange: [0, a, Math.min(b, 1), 1], outputRange: [from, from, to, to], easing: ease } as never);
}

/**
 * Transition de page : à chaque changement d'écran, un rideau (au style propre à la page) couvre
 * l'écran, le nom de la page apparaît en grand (flou → net), puis le rideau s'ouvre pendant que la
 * nouvelle page se précise en zoomant. Le rideau est posé avant l'affichage de la nouvelle page :
 * aucun éclair de contenu.
 */
export function PageTransition({ children, chrome }: { children: ReactNode; chrome?: ReactNode }) {
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();
  const wide = width >= 960;
  const web = Platform.OS === 'web';
  const prev = useRef<string | null>(null);
  const p = useRef(new Animated.Value(1)).current; // 0 = tout couvert … 1 = page révélée
  const [label, setLabel] = useState('');
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [variant, setVariant] = useState<Variant>('curtain');

  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = pathname;
    // Premier affichage, ou redirection depuis la racine : pas de rideau.
    if (before === null || before === '/' || before === '/start' || before === pathname) return;
    const v = variantFor(pathname);
    setVariant(!web && v === 'iris' ? 'curtain' : v); // le cercle a besoin du web
    setLabel(titleFor(pathname));
    setCount((c) => c + 1);
    setPlaying(true);
    p.stopAnimation();
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: DURATION, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (finished) setPlaying(false);
    });
  }, [pathname, p, web]);

  const pageStyle = {
    flex: 1,
    opacity: p.interpolate({ inputRange: [0, 0.4, 0.75, 1], outputRange: [0.4, 0.4, 1, 1] }),
    transform: [{ scale: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1.09, 1.09, 1], easing: Easing.out(Easing.cubic) } as never) }],
    ...(web ? { filter: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: ['blur(14px)', 'blur(14px)', 'blur(0px)'], easing: Easing.out(Easing.cubic) } as never) } : null),
  };

  const H = height + 40;
  const W = width + 40;
  const diag = Math.hypot(width, height) + 120;

  /** Les éléments du rideau, selon le style de transition. */
  const cover = () => {
    switch (variant) {
      case 'curtain':
      case 'curtainDown':
      case 'shutters':
        return Array.from({ length: PANES }, (_, i) => {
          const down = variant === 'curtainDown' || (variant === 'shutters' && i % 2 === 1);
          const order = variant === 'curtainDown' ? PANES - 1 - i : i;
          const a = OPEN + order * (variant === 'shutters' ? 0.04 : 0.045);
          return (
            <Animated.View
              key={i}
              style={[
                styles.pane,
                {
                  left: `${(i * 100) / PANES}%`,
                  width: `${100 / PANES + 0.2}%`,
                  backgroundColor: i % 2 ? NAVY2 : NAVY,
                  transform: [{ translateY: seg(p, a, a + 0.4, 0, down ? H : -H) }],
                },
              ]}
            >
              <View style={[styles.edgeH, down ? { top: 0 } : { bottom: 0 }]} />
            </Animated.View>
          );
        });
      case 'blinds': {
        const rows = wide ? 7 : 9;
        const rowH = Math.ceil(height / rows) + 1;
        return Array.from({ length: rows }, (_, i) => {
          const right = i % 2 === 0;
          const a = OPEN + i * 0.04;
          return (
            <Animated.View
              key={i}
              style={[
                styles.bar,
                {
                  top: i * (height / rows),
                  height: rowH,
                  backgroundColor: i % 2 ? NAVY2 : NAVY,
                  transform: [{ translateX: seg(p, a, a + 0.4, 0, right ? W : -W) }],
                },
              ]}
            >
              <View style={[styles.edgeV, right ? { right: 0 } : { left: 0 }]} />
            </Animated.View>
          );
        });
      }
      case 'doors':
        return [
          <Animated.View key="l" style={[styles.pane, { left: 0, width: '50.2%', backgroundColor: NAVY, transform: [{ translateX: seg(p, OPEN, 0.92, 0, -(width / 2 + 4)) }] }]}>
            <View style={[styles.edgeV, { right: 0 }]} />
          </Animated.View>,
          <Animated.View key="r" style={[styles.pane, { right: 0, width: '50.2%', backgroundColor: NAVY2, transform: [{ translateX: seg(p, OPEN, 0.92, 0, width / 2 + 4) }] }]}>
            <View style={[styles.edgeV, { left: 0 }]} />
          </Animated.View>,
        ];
      case 'swipe':
        return [
          <Animated.View key="o" style={[styles.pane, { left: 0, right: 0, backgroundColor: ORANGE, transform: [{ translateX: seg(p, OPEN + 0.08, 0.96, 0, W) }] }]} />,
          <Animated.View key="n" style={[styles.pane, { left: 0, right: 0, backgroundColor: NAVY, transform: [{ translateX: seg(p, OPEN, 0.86, 0, W) }] }]} />,
        ];
      case 'mosaic': {
        const cols = wide ? 9 : 6;
        const size = width / cols;
        const rows = Math.ceil(height / size);
        const maxD = Math.hypot(cols / 2, rows / 2);
        const tiles = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const d = Math.hypot(c + 0.5 - cols / 2, r + 0.5 - rows / 2) / maxD;
            const a = OPEN - 0.02 + d * 0.3;
            tiles.push(
              <Animated.View
                key={`${r}-${c}`}
                style={{
                  position: 'absolute',
                  left: c * size,
                  top: r * size,
                  width: size + 1,
                  height: size + 1,
                  backgroundColor: (r + c) % 2 ? NAVY2 : NAVY,
                  transform: [{ scale: seg(p, a, a + 0.26, 1, 0) }],
                }}
              />,
            );
          }
        }
        return tiles;
      }
      case 'iris': {
        // Un cercle qui grandit ; son ombre portée géante couvre tout ce qui est en dehors.
        const D = seg(p, OPEN, 0.94, 0, diag);
        return [
          <Animated.View
            key="ring"
            style={
              {
                position: 'absolute',
                left: Animated.subtract(width / 2, Animated.divide(D, 2)),
                top: Animated.subtract(height / 2, Animated.divide(D, 2)),
                width: D,
                height: D,
                borderRadius: diag,
                borderWidth: 3,
                borderColor: ORANGE,
                boxShadow: `0 0 0 ${diag}px ${NAVY}`,
              } as object
            }
          />,
        ];
      }
    }
  };

  const labelSize = wide ? 84 : 40;

  return (
    <View style={{ flex: 1 }}>
      {/* Hors transition, aucun effet (flou, zoom) ne reste sur la page. */}
      <Animated.View style={(playing ? pageStyle : { flex: 1 }) as object}>{children}</Animated.View>
      {/* Barre du bas : reste nette, mais le rideau passe par-dessus. */}
      {chrome}

      {playing && (
        <View key={count} pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 9999, overflow: 'hidden' }]}>
          {cover()}

          {/* Nom de la page, au centre du rideau. */}
          <Animated.View
            style={[
              styles.center,
              {
                opacity: p.interpolate({ inputRange: [0, 0.12, 0.4, 0.5], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateY: p.interpolate({ inputRange: [0, 0.14, 0.4, 0.5], outputRange: [50, 0, 0, -70], extrapolate: 'clamp' }) },
                ],
                ...(web
                  ? { filter: p.interpolate({ inputRange: [0, 0.14, 0.4, 0.5], outputRange: ['blur(18px)', 'blur(0px)', 'blur(0px)', 'blur(10px)'], extrapolate: 'clamp' }) }
                  : null),
              } as object,
            ]}
          >
            <ThemedText themeColor="textSecondary" style={{ fontFamily: Fonts.mono, textTransform: 'uppercase', letterSpacing: 2, fontSize: 12 }}>
              Padel Match
            </ThemedText>
            <ThemedText
              style={{
                fontSize: labelSize,
                lineHeight: labelSize,
                fontWeight: '300',
                letterSpacing: wide ? -3 : -1.5,
                textTransform: 'uppercase',
                textAlign: 'center',
                color: '#FFFFFF',
              }}
            >
              {label}
              <ThemedText style={{ color: ORANGE, fontSize: labelSize, lineHeight: labelSize, fontWeight: '300' }}>.</ThemedText>
            </ThemedText>
            <View style={styles.rule} />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { position: 'absolute', top: 0, bottom: 0 },
  bar: { position: 'absolute', left: 0, right: 0 },
  edgeH: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: ORANGE },
  edgeV: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: ORANGE },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24 },
  rule: { width: 64, height: 2, backgroundColor: ORANGE },
});
