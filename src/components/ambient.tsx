import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

/** Fond commun à tous les écrans : bleu marine profond + lueurs orange et bleue. */
export function Ambient() {
  return (
    // overflow hidden : sans lui les halos débordent et le téléphone peut faire glisser toute la page.
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#081329', overflow: 'hidden' }]}>
      <LinearGradient
        colors={['rgba(28,60,120,0.5)', 'rgba(8,19,41,0)']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 520 }}
      />
      <View style={[styles.orb, { top: -220, left: -160, backgroundColor: 'rgba(255,138,61,0.06)' }]} />
      <View style={[styles.orb, { bottom: -260, right: -200, backgroundColor: 'rgba(77,150,255,0.08)' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 560, height: 560, borderRadius: 280 },
});
