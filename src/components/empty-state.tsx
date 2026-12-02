import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Message centré quand une liste est vide (ou n'a pas pu se charger). */
/** `emoji` n’est plus affiché : il reste dans la signature pour ne pas toucher tous les écrans. */
export function EmptyState({ text }: { emoji?: string; text: string }) {
  return (
    <View style={styles.empty}>
      <View style={{ width: 28, height: 2, borderRadius: 1, backgroundColor: '#FF8A3D', marginBottom: 6 }} />
      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 20 },
});
