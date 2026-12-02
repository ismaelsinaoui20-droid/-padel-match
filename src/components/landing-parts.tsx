import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Carte qui flotte nettement : elle monte et descend, dérive de gauche à droite et se balance.
 * Chaque mouvement a son propre rythme, pour que le déplacement ne paraisse pas mécanique.
 */
export function Floating({
  children,
  style,
  rotate = '0deg',
  delay = 0,
  amplitude = 26,
  drift,
  sway = 5,
  travel,
  reverse,
  speed = 4600,
}: {
  children: ReactNode;
  style?: ViewStyle;
  rotate?: string;
  delay?: number;
  /** Déplacement vertical (px) de part et d'autre de la position de départ. */
  amplitude?: number;
  /** Déplacement horizontal (px) ; par défaut proche de l'amplitude. */
  drift?: number;
  /** Balancement (degrés) autour de l'inclinaison de départ. */
  sway?: number;
  /** Si défini : la carte fait des allers-retours d'un bord à l'autre sur cette distance (px). */
  travel?: number;
  /** Part du côté opposé (avec `travel`). */
  reverse?: boolean;
  /** Durée (ms) d'une traversée complète (avec `travel`). */
  speed?: number;
}) {
  const dx = drift ?? amplitude * 0.8;
  const base = parseFloat(rotate) || 0;
  const y = useRef(new Animated.Value(0)).current;
  const x = useRef(new Animated.Value(0)).current;
  const r = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Un aller-retour sinusoïdal en boucle, après un départ décalé.
    const swing = (value: Animated.Value, duration: number, wait: number) =>
      Animated.sequence([
        Animated.delay(wait),
        Animated.loop(
          Animated.sequence([
            Animated.timing(value, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(value, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          ]),
        ),
      ]);
    const loops = [swing(y, 2200, delay), swing(x, travel != null ? speed : 3100, travel != null ? 0 : delay + 300), swing(r, 3700, delay + 600)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [y, x, r, delay, travel, speed]);

  return (
    <Animated.View
      style={[
        styles.floating,
        style,
        {
          transform: [
            {
              translateX: x.interpolate({
                inputRange: [0, 1],
                outputRange: travel != null ? (reverse ? [travel, 0] : [0, travel]) : [-dx, dx],
              }),
            },
            { translateY: y.interpolate({ inputRange: [0, 1], outputRange: [amplitude, -amplitude] }) },
            { rotate: r.interpolate({ inputRange: [0, 1], outputRange: [`${base - sway}deg`, `${base + sway}deg`] }) },
          ],
        },
      ]}
    >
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

const AVATAR_COLORS = ['#FF8A3D', '#6FD3FF', '#B79CFF', '#FFD166'];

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
          borderColor: 'rgba(255,138,61,0.55)',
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
        borderColor: '#11213F',
        marginLeft: index === 0 ? 0 : -8,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ThemedText style={{ color: '#1F0B00', fontSize: size * 0.4, lineHeight: size * 0.5, fontWeight: '700' }}>{letter}</ThemedText>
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
        <View style={[styles.tag, { backgroundColor: 'rgba(255,138,61,0.14)' }]}>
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
          Parfait pour moi
        </ThemedText>
      </View>
      <View style={[styles.tag, { alignSelf: 'flex-start', backgroundColor: 'rgba(255,138,61,0.14)', paddingVertical: 6, paddingHorizontal: 10 }]}>
        <ThemedText type="small" style={{ color: theme.primary, fontWeight: '600' }}>
          Confirmé · 18h00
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

/**
 * Terrain de padel en 3D (transformations CSS) : sol bleu, lignes blanches, filet,
 * vitre de fond et grillages latéraux. Proportions réelles : 10 m x 20 m.
 */
const COURT_TILT = 52;

/** Dimensions du terrain 3D et projection à l'écran (même maths que la transformation CSS). */
export function courtGeometry(width: number, height: number, fit = 0.86) {
  const th = (COURT_TILT * Math.PI) / 180;
  const cw = Math.min(width * 0.8, (height * fit) / (2 * Math.sin(th)));
  const cl = cw * 2;
  const wall = cw * 0.3;
  const d = cw * 3.2;
  const cx = width / 2;
  const cy = height * 0.5 + height * 0.03;
  const proj = (X: number, Y: number, Z: number) => {
    const zp = Y * Math.sin(th) + Z * Math.cos(th);
    const yp = Y * Math.cos(th) - Z * Math.sin(th);
    const k = d / (d - zp);
    return { x: cx + X * k, y: cy + yp * k };
  };
  // Sommet de la vitre latérale au fond et devant, et ligne de fond devant (sol).
  const farTop = proj(-cw / 2, -cl / 2, wall);
  const nearTop = proj(-cw / 2, cl / 2, wall);
  const nearFloor = proj(-cw / 2, cl / 2, 0);
  const hw1 = cx - farTop.x;
  const hw2 = cx - nearTop.x;
  return {
    cw, cl, wall, d, cx, cy,
    /** zone de jeu des cartes : entre les vitres latérales, du haut de la vitre de fond à la ligne de fond devant */
    yMin: farTop.y,
    yMax: Math.min(nearFloor.y, height - 12),
    y1: farTop.y,
    hw1,
    slope: (hw2 - hw1) / (nearTop.y - farTop.y),
  };
}

/** Pose de la caméra autour du terrain : décalage écran (px), inclinaison, rotation sur lui-même (deg) et zoom. */
export type CourtPose = { tx: number; ty: number; rx: number; rz: number; s: number };

export function PadelCourt3D({
  width,
  height,
  fit,
  t,
  poses,
}: {
  width: number;
  height: number;
  fit?: number;
  /** Avancement de la scène (0, 1, 2…) : la caméra glisse d'une pose à l'autre. Web uniquement. */
  t?: Animated.Value;
  poses?: CourtPose[];
}) {
  const { cw, cl, wall } = courtGeometry(width, height, fit);
  const d = cw * 3.2;
  const animated = Platform.OS === 'web' && t && poses && poses.length > 1;
  const transform = animated
    ? t.interpolate({
        inputRange: poses.map((_, i) => i),
        outputRange: poses.map(
          (q) =>
            `translate(${q.tx}px, ${q.ty}px) perspective(${d}px) rotateX(${q.rx}deg) rotateZ(${q.rz}deg) scale3d(${q.s}, ${q.s}, ${q.s})`,
        ),
      })
    : [{ perspective: d }, { rotateX: `${COURT_TILT}deg` }];
  const net = cw * 0.1; // ~0,9 m
  const line = Math.max(2, cw * 0.012);
  const white = 'rgba(255,255,255,0.95)';
  const preserve = { transformStyle: 'preserve-3d' } as object;
  return (
    <Animated.View
      pointerEvents="none"
      style={
        {
          position: 'absolute',
          width: cw,
          height: cl,
          left: (width - cw) / 2,
          top: height * 0.5 - cl / 2 + height * 0.03,
          transform,
          ...preserve,
        } as object
      }
    >
      {/* sol */}
      <LinearGradient
        colors={['#2B7BE0', '#2468C8', '#1D58B0']}
        style={[StyleSheet.absoluteFill, { borderWidth: line * 2, borderColor: '#0B2A5C' }]}
      />
      {/* lignes : contour, lignes de service, ligne centrale */}
      <View style={{ position: 'absolute', top: line * 2, bottom: line * 2, left: line * 2, right: line * 2, borderWidth: line, borderColor: white }} />
      <View style={{ position: 'absolute', left: line * 2, right: line * 2, top: '15.25%', height: line, backgroundColor: white }} />
      <View style={{ position: 'absolute', left: line * 2, right: line * 2, bottom: '15.25%', height: line, backgroundColor: white }} />
      <View style={{ position: 'absolute', left: '50%', width: line, top: '15.25%', bottom: '15.25%', marginLeft: -line / 2, backgroundColor: white }} />
      <LinearGradient
        colors={['rgba(8,19,41,0.55)', 'rgba(8,19,41,0)', 'rgba(255,255,255,0.10)']}
        style={StyleSheet.absoluteFill}
      />

      {/* vitre de fond (côté loin) */}
      <View
        style={
          {
            position: 'absolute', left: 0, right: 0, top: -wall, height: wall,
            backgroundColor: 'rgba(170,215,255,0.22)',
            borderWidth: 2, borderColor: 'rgba(255,255,255,0.75)',
            transform: [{ rotateX: '-90deg' }], transformOrigin: 'bottom', ...preserve,
          } as object
        }
      />
      {/* grillages latéraux */}
      <View
        style={
          {
            position: 'absolute', left: 0, top: 0, bottom: 0, width: wall,
            backgroundColor: 'rgba(200,225,255,0.12)',
            borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
            transform: [{ rotateY: '-90deg' }], transformOrigin: 'left', ...preserve,
          } as object
        }
      />
      <View
        style={
          {
            position: 'absolute', right: 0, top: 0, bottom: 0, width: wall,
            backgroundColor: 'rgba(200,225,255,0.12)',
            borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
            transform: [{ rotateY: '90deg' }], transformOrigin: 'right', ...preserve,
          } as object
        }
      />
      {/* filet */}
      <View
        style={
          {
            position: 'absolute', left: 0, right: 0, bottom: '50%', height: net,
            backgroundColor: 'rgba(10,22,48,0.55)',
            borderTopWidth: Math.max(3, cw * 0.016), borderTopColor: '#fff',
            borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.6)',
            transform: [{ rotateX: '-90deg' }], transformOrigin: 'bottom', ...preserve,
          } as object
        }
      />
    </Animated.View>
  );
}

/**
 * Carte qui rebondit comme une balle de padel à l'intérieur du terrain : vitesse constante,
 * rebond sur les vitres latérales (inclinées par la perspective), sur la vitre de fond et devant.
 * Écrasement léger à l'impact et inclinaison selon la direction.
 */
export function Bouncy({
  children,
  geom,
  width,
  start,
  velocity,
}: {
  children: ReactNode;
  geom: ReturnType<typeof courtGeometry>;
  width: number;
  /** Position de départ (0..1) dans la zone de jeu. */
  start: { x: number; y: number };
  /** Vitesse de départ en px/s. */
  velocity: { x: number; y: number };
}) {
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const rot = useRef(new Animated.Value(0)).current;
  const sx = useRef(new Animated.Value(1)).current;
  const sy = useRef(new Animated.Value(1)).current;
  const height = useRef(130);
  const live = useRef({ geom, width });
  live.current = { geom, width };

  useEffect(() => {
    const PAD = 8;
    const s = { x: 0, y: 0, vx: velocity.x, vy: velocity.y, ix: 0, iy: 0, r: 0, init: false };
    let last = 0;
    let raf = 0;
    const frame = (now: number) => {
      const { geom: g, width: cw } = live.current;
      const hw = (y: number) => g.hw1 + (y - g.y1) * g.slope;
      const lo = (y: number) => g.cx - hw(y) + PAD;
      const hi = (y: number) => g.cx + hw(y) - PAD - cw;
      const maxY = Math.max(g.yMin, g.yMax - height.current);
      if (!s.init) {
        s.y = g.yMin + start.y * (maxY - g.yMin);
        s.x = lo(s.y) + start.x * Math.max(0, hi(s.y) - lo(s.y));
        s.init = true;
      }
      const dt = last ? Math.min(0.04, (now - last) / 1000) : 0;
      last = now;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      // vitre de fond (haut) et ligne de fond devant (bas)
      if (s.y < g.yMin) { s.y = g.yMin; s.vy = Math.abs(s.vy); s.iy = 1; }
      else if (s.y > maxY) { s.y = maxY; s.vy = -Math.abs(s.vy); s.iy = 1; }
      // vitres latérales : murs inclinés, on réfléchit la vitesse sur leur normale
      const L = lo(s.y);
      const R = hi(s.y);
      if (R <= L) {
        s.x = (L + R) / 2;
      } else if (s.x < L) {
        s.x = L;
        const n = Math.hypot(1, g.slope);
        const nx = 1 / n, ny = g.slope / n;
        const dot = s.vx * nx + s.vy * ny;
        if (dot < 0) { s.vx -= 2 * dot * nx; s.vy -= 2 * dot * ny; s.ix = 1; }
      } else if (s.x > R) {
        s.x = R;
        const n = Math.hypot(1, g.slope);
        const nx = -1 / n, ny = g.slope / n;
        const dot = s.vx * nx + s.vy * ny;
        if (dot < 0) { s.vx -= 2 * dot * nx; s.vy -= 2 * dot * ny; s.ix = 1; }
      }
      s.ix = Math.max(0, s.ix - dt * 5);
      s.iy = Math.max(0, s.iy - dt * 5);
      const target = (s.vx > 0 ? 1 : -1) * 4 + (s.vy > 0 ? 1 : -1) * 1.5;
      s.r += (target - s.r) * Math.min(1, dt * 6);
      tx.setValue(s.x);
      ty.setValue(s.y);
      rot.setValue(s.r);
      sx.setValue(1 - 0.12 * s.ix + 0.07 * s.iy);
      sy.setValue(1 - 0.12 * s.iy + 0.07 * s.ix);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      onLayout={(e) => { height.current = e.nativeEvent.layout.height; }}
      style={[
        styles.floating,
        {
          top: 0,
          left: 0,
          width,
          transform: [
            { translateX: tx },
            { translateY: ty },
            { rotate: rot.interpolate({ inputRange: [-20, 20], outputRange: ['-20deg', '20deg'] }) },
            { scaleX: sx },
            { scaleY: sy },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export const COURT_FIT = 0.92;

/** Les cartes qui rebondissent sur les vitres du terrain (même repère que le terrain de la scène d'accueil). */
export function HeroCards({ width, height, compact }: { width: number; height: number; compact: boolean }) {
  const geom = courtGeometry(width, height, COURT_FIT);
  const g = compact ? 160 : 215;
  const c = 220;
  const l = 230;
  // Sur téléphone, le terrain est étroit : une seule carte, et aucune si le terrain est trop petit.
  if (compact) {
    if (height < 280) return null;
    return (
      <View pointerEvents="none" style={{ width, height }}>
        <Bouncy geom={geom} width={g} start={{ x: 0.5, y: 0.6 }} velocity={{ x: 70, y: 55 }}>
          <MiniChatCard />
        </Bouncy>
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <Bouncy geom={geom} width={g} start={{ x: 0.1, y: 0.05 }} velocity={{ x: 100, y: 75 }}>
        <MiniGroupCard />
      </Bouncy>
      <Bouncy geom={geom} width={c} start={{ x: 0.9, y: 0.5 }} velocity={{ x: -90, y: 110 }}>
        <MiniChatCard />
      </Bouncy>
      <Bouncy geom={geom} width={l} start={{ x: 0.3, y: 0.95 }} velocity={{ x: 110, y: -70 }}>
        <MiniLevelCard />
      </Bouncy>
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
    backgroundColor: 'rgba(255,138,61,0.07)',
  },
  sunCore: {
    position: 'absolute',
    top: '24%',
    alignSelf: 'center',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,138,61,0.10)',
  },
  court: {
    position: 'absolute',
    top: '30%',
    bottom: '-14%',
    left: '10%',
    right: '10%',
    borderWidth: 2,
    borderColor: 'rgba(255,138,61,0.22)',
    borderRadius: 6,
    transform: [{ perspective: 800 }, { rotateX: '52deg' }],
  },
  courtLine: { position: 'absolute', backgroundColor: 'rgba(255,138,61,0.22)' },
});
