import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

/** Message centré quand une liste est vide (ou n'a pas pu se charger). */
export function EmptyState({ emoji, text }: { emoji: string; text: string }) {
  return (
    <View style={styles.empty}>
      <ThemedText style={{ fontSize: 34 }}>{emoji}</ThemedText>
      <ThemedText themeColor="textSecondary" style={{ textAlign: 'center' }}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 20 },
});
