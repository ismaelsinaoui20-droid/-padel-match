import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

/** En-tête de page : petit sur-titre, grand titre avec un mot d'accent en serif italique, sous-titre. */
export function PageHeader({
  eyebrow,
  title,
  accent,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  subtitle?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      {eyebrow ? (
        <ThemedText type="eyebrow" style={{ color: theme.primary }}>
          {eyebrow}
        </ThemedText>
      ) : null}
      <ThemedText type="title" style={styles.title}>
        {title}
        {accent ? (
          <>
            {' '}
            <ThemedText type="serif" style={{ color: theme.primary, fontSize: 44, lineHeight: 46 }}>
              {accent}
            </ThemedText>
          </>
        ) : null}
      </ThemedText>
      {subtitle ? (
        <ThemedText themeColor="textSecondary" style={styles.subtitle}>
          {subtitle}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 8, marginBottom: 12, paddingHorizontal: 4 },
  title: { fontSize: 40, lineHeight: 46 },
  subtitle: { fontSize: 14, lineHeight: 20 },
});
