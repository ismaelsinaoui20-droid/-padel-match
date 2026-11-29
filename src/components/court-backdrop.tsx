import { StyleSheet, View } from 'react-native';

/**
 * Décor : lignes d'un terrain de padel vu de dessus, en lime très discret,
 * avec une lueur en haut. Se place en premier enfant d'un écran (position absolue).
 */
export function CourtBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.glow} />
      <View style={styles.court}>
        <View style={styles.net} />
        <View style={[styles.serviceLine, { top: '22%' }]} />
        <View style={[styles.serviceLine, { top: '78%' }]} />
        <View style={styles.centerLine} />
      </View>
    </View>
  );
}

const LINE = 'rgba(198,255,61,0.13)';

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
    top: -140,
    alignSelf: 'center',
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(198,255,61,0.045)',
  },
  court: {
    position: 'absolute',
    top: '8%',
    bottom: '8%',
    left: 24,
    right: 24,
    borderWidth: 2,
    borderColor: LINE,
    borderRadius: 6,
    transform: [{ perspective: 900 }, { rotateX: '38deg' }],
  },
  net: { position: 'absolute', top: '50%', left: 0, right: 0, height: 2, backgroundColor: LINE },
  serviceLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: LINE },
  centerLine: { position: 'absolute', top: '22%', bottom: '22%', left: '50%', width: 2, backgroundColor: LINE },
});
