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
  '/admin-login': 'Administration',
  '/forgot-password': 'Mot de passe oublié',
  '/reset-password': 'Réinitialisation',
  '/new-password': 'Nouveau mot de passe',
  '/region': 'Ta région',
  '/profile': 'Mon profil',
  '/account': 'Mon compte',
  '/admin': 'Administration',
  '/admin-groups': 'Les groupes',
  '/admin-players': 'Les joueurs',
  '/admin-banned': 'Joueurs bannis',
  '/admin-reports': 'Signalements',
  '/availability': 'Disponibilités',
  '/duo': 'Binôme',
  '/matching': 'Ton groupe',
  '/saved-players': 'Joueurs enregistrés',
  '/search-player': 'Chercher un joueur',
  '/messages': 'Messages',
};

function titleFor(path: string) {
  if (TITLES[path]) return TITLES[path];
  if (path.startsWith('/chat/')) return 'Le groupe';
  if (path.startsWith('/dm/')) return 'Discussion privée';
  return 'Padel Match';
}

const PANES = 6;
const DURATION = 1500;

/**
 * Transition de page : à chaque changement d'écran, un rideau de six vitres sombres couvre l'écran,
 * le nom de la page apparaît en grand (flou → net), puis les vitres se lèvent l'une après l'autre
 * pendant que la nouvelle page se précise en zoomant. Le rideau est posé avant l'affichage de la
 * nouvelle page : aucun éclair de contenu.
 */
export function PageTransition({ children, chrome }: { children: ReactNode; chrome?: ReactNode }) {
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();
  const wide = width >= 960;
  const prev = useRef<string | null>(null);
  const p = useRef(new Animated.Value(1)).current; // 0 = tout couvert … 1 = page révélée
  const [label, setLabel] = useState('');
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false);

  useLayoutEffect(() => {
    const before = prev.current;
    prev.current = pathname;
    // Premier affichage, ou redirection depuis la racine : pas de rideau.
    if (before === null || before === '/' || before === pathname) return;
    setLabel(titleFor(pathname));
    setCount((c) => c + 1);
    setPlaying(true);
    p.stopAnimation();
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: DURATION, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (finished) setPlaying(false);
    });
  }, [pathname, p]);

  const web = Platform.OS === 'web';
  const pageStyle = {
    flex: 1,
    opacity: p.interpolate({ inputRange: [0, 0.4, 0.75, 1], outputRange: [0.4, 0.4, 1, 1] }),
    transform: [{ scale: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1.09, 1.09, 1], easing: Easing.out(Easing.cubic) } as never) }],
    ...(web ? { filter: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: ['blur(14px)', 'blur(14px)', 'blur(0px)'], easing: Easing.out(Easing.cubic) } as never) } : null),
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
          {Array.from({ length: PANES }, (_, i) => {
            const start = 0.44 + i * 0.045;
            return (
              <Animated.View
                key={i}
                style={[
                  styles.pane,
                  {
                    left: `${(i * 100) / PANES}%`,
                    width: `${100 / PANES + 0.2}%`,
                    backgroundColor: i % 2 ? '#0B1B3A' : '#060E22',
                    transform: [
                      {
                        translateY: p.interpolate({
                          inputRange: [0, start, start + 0.4, 1],
                          outputRange: [0, 0, -(height + 40), -(height + 40)],
                          easing: Easing.inOut(Easing.cubic),
                        } as never),
                      },
                    ],
                  },
                ]}
              >
                <View style={styles.paneEdge} />
              </Animated.View>
            );
          })}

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
              <ThemedText style={{ color: '#FF8A3D', fontSize: labelSize, lineHeight: labelSize, fontWeight: '300' }}>.</ThemedText>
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
  paneEdge: { position: 'absolute', left: 0, bottom: 0, right: 0, height: 3, backgroundColor: '#FF8A3D' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 24 },
  rule: { width: 64, height: 2, backgroundColor: '#FF8A3D' },
});
