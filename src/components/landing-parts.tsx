import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Carte qui flotte doucement (boucle haut/bas) et reste inclinée. */
export function Floating({
  children,
  style,
  rotate = '0deg',
  delay = 0,
  amplitude = 8,
}: {
  children: ReactNode;
  style?: ViewStyle;
  rotate?: string;
  delay?: number;
  amplitude?: number;
}) {
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -amplitude, duration: 2600, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(y, { toValue: amplitude, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [y, delay, amplitude]);

  return (
    <Animated.View style={[styles.floating, style, { transform: [{ translateY: y }, { rotate }] }]}>
      {children}
    </Animated.View>
  );
}

/** Apparition en fondu + glissement vers le haut au premier rendu. */
export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: ViewStyle }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 700, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

const AVATAR_COLORS = ['#C6FF3D', '#FF7A3D', '#6FD3FF', '#B79CFF'];

export function Avatar({ letter, index, size = 34, empty }: { letter?: string; index: number; size?: number; empty?: boolean }) {
  const theme = useTheme();
  if (empty) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: 'rgba(198,255,61,0.55)',
          marginLeft: index === 0 ? 0 : -8,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ThemedText style={{ color: theme.primary, fontSize: 14, lineHeight: 16 }}>+</ThemedText>
      </View>
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length],
        borderWidth: 2,
        borderColor: '#101828',
        marginLeft: index === 0 ? 0 : -8,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ThemedText style={{ color: '#0A1200', fontSize: size * 0.4, lineHeight: size * 0.5, fontWeight: '700' }}>{letter}</ThemedText>
    </View>
  );
}

/** Mini carte "groupe" utilisée dans le visuel du hero. */
export function MiniGroupCard() {
  const theme = useTheme();
  return (
    <View style={styles.mini}>
      <View style={styles.rowBetween}>
        <ThemedText type="eyebrow" themeColor="textSecondary">
          Samedi 14
        </ThemedText>
        <View style={[styles.tag, { backgroundColor: 'rgba(198,255,61,0.14)' }]}>
          <ThemedText type="eyebrow" style={{ color: theme.primary, fontSize: 10 }}>
            P100
          </ThemedText>
        </View>
      </View>
      <ThemedText style={{ fontSize: 20, lineHeight: 24, fontWeight: '500', letterSpacing: -0.6 }}>Groupe de Tunis</ThemedText>
      <View style={[styles.row, { marginTop: 4 }]}>
        <Avatar letter="A" index={0} />
        <Avatar letter="M" index={1} />
        <Avatar letter="Y" index={2} />
        <Avatar empty index={3} />
        <ThemedText type="small" themeColor="textSecondary" style={{ marginLeft: 10 }}>
          3 / 4
        </ThemedText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: '75%', backgroundColor: theme.accent }]} />
      </View>
      <ThemedText type="small" style={{ color: theme.accent, fontWeight: '600' }}>
        Plus qu’un joueur !
      </ThemedText>
    </View>
  );
}

export function MiniChatCard() {
  const theme = useTheme();
  return (
    <View style={[styles.mini, { gap: 8 }]}>
      <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.07)' }]}>
        <ThemedText type="small">Samedi 18h, ça vous va ?</ThemedText>
      </View>
      <View style={[styles.bubble, { alignSelf: 'flex-end', backgroundColor: theme.primary }]}>
        <ThemedText type="small" style={{ color: theme.textOnPrimary, fontWeight: '600' }}>
          Parfait pour moi 👌
        </ThemedText>
      </View>
      <View style={[styles.tag, { alignSelf: 'flex-start', backgroundColor: 'rgba(198,255,61,0.14)', paddingVertical: 6, paddingHorizontal: 10 }]}>
        <ThemedText type="small" style={{ color: theme.primary, fontWeight: '600' }}>
          🔒 Confirmé · 18h00
        </ThemedText>
      </View>
    </View>
  );
}

export function MiniLevelCard() {
  const theme = useTheme();
  const levels = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000'];
  return (
    <View style={[styles.mini, { gap: 10 }]}>
      <ThemedText type="eyebrow" themeColor="textSecondary">
        Ton niveau
      </ThemedText>
      <View style={styles.levelWrap}>
        {levels.map((l) => {
          const on = l === 'P100';
          return (
            <View
              key={l}
              style={[
                styles.levelChip,
                on
                  ? { backgroundColor: theme.primary, borderColor: theme.primary }
                  : { borderColor: 'rgba(255,255,255,0.14)' },
              ]}
            >
              <ThemedText type="smallBold" style={{ color: on ? theme.textOnPrimary : theme.textSecondary, fontSize: 12 }}>
                {l}
              </ThemedText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Visuel du hero : ciel de nuit, lueur lime, lignes de terrain, cartes flottantes. */
export function HeroVisual({ wide }: { wide: boolean }) {
  const h = wide ? 580 : 540;
  return (
    <View style={[styles.hero, { height: h }]}>
      <LinearGradient
        colors={['#0F2A36', '#10353A', '#0B1822']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.sun} />
      <View style={styles.sunCore} />
      <View style={styles.court}>
        <View style={[styles.courtLine, { top: '50%', left: 0, right: 0, height: 2 }]} />
        <View style={[styles.courtLine, { top: '24%', left: 0, right: 0, height: 2 }]} />
        <View style={[styles.courtLine, { top: '76%', left: 0, right: 0, height: 2 }]} />
        <View style={[styles.courtLine, { top: '24%', bottom: '24%', left: '50%', width: 2 }]} />
      </View>
      <LinearGradient
        colors={['rgba(7,11,20,0)', 'rgba(7,11,20,0.75)']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 160 }}
      />

      <Floating rotate="-4deg" style={{ top: wide ? 44 : 30, left: wide ? 28 : 14, width: wide ? 280 : 232 }}>
        <MiniGroupCard />
      </Floating>
      <Floating rotate="3deg" delay={500} style={{ top: wide ? 210 : 190, right: wide ? 26 : 10, width: wide ? 270 : 240 }}>
        <MiniChatCard />
      </Floating>
      <Floating rotate="-2deg" delay={900} amplitude={6} style={{ bottom: wide ? 36 : 26, left: wide ? 70 : 28, width: wide ? 300 : 250 }}>
        <MiniLevelCard />
      </Floating>
    </View>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mini: {
    gap: 10,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: 'rgba(14,21,36,0.82)',
    ...Platform.select({
      web: { boxShadow: '0 30px 60px -20px rgba(0,0,0,0.75)', backdropFilter: 'blur(16px)' } as object,
      default: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 24, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
    }),
  },
  tag: { paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999 },
  track: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  bubble: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, maxWidth: '90%' },
  levelWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  levelChip: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  hero: {
    width: '100%',
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Glass.line,
  },
  sun: {
    position: 'absolute',
    top: '12%',
    alignSelf: 'center',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(198,255,61,0.07)',
  },
  sunCore: {
    position: 'absolute',
    top: '24%',
    alignSelf: 'center',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(198,255,61,0.10)',
  },
  court: {
    position: 'absolute',
    top: '30%',
    bottom: '-14%',
    left: '10%',
    right: '10%',
    borderWidth: 2,
    borderColor: 'rgba(198,255,61,0.22)',
    borderRadius: 6,
    transform: [{ perspective: 800 }, { rotateX: '52deg' }],
  },
  courtLine: { position: 'absolute', backgroundColor: 'rgba(198,255,61,0.22)' },
});
