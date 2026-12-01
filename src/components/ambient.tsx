import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

/** Fond commun à tous les écrans : nuit profonde + lueurs lime et orange. */
export function Ambient() {
  return (
    // overflow hidden : sans lui les halos débordent et le téléphone peut faire glisser toute la page.
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#070B14', overflow: 'hidden' }]}>
      <LinearGradient
        colors={['rgba(24,52,64,0.55)', 'rgba(7,11,20,0)']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 520 }}
      />
      <View style={[styles.orb, { top: -220, left: -160, backgroundColor: 'rgba(198,255,61,0.06)' }]} />
      <View style={[styles.orb, { bottom: -260, right: -200, backgroundColor: 'rgba(255,122,61,0.05)' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  orb: { position: 'absolute', width: 560, height: 560, borderRadius: 280 },
});
