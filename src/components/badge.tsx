import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type Tone = 'primary' | 'accent' | 'danger' | 'neutral';

/** Petite pastille d'état (« Complet », « Banni », « P100 »…). */
export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const theme = useTheme();
  const palette = {
    primary: { color: theme.primary, bg: 'rgba(255,138,61,0.14)', border: 'rgba(255,138,61,0.4)' },
    accent: { color: theme.accent, bg: 'rgba(255,210,63,0.12)', border: 'rgba(255,210,63,0.4)' },
    danger: { color: theme.danger, bg: 'rgba(255,92,122,0.12)', border: 'rgba(255,92,122,0.45)' },
    neutral: { color: theme.textSecondary, bg: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.12)' },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <ThemedText type="smallBold" style={[styles.text, { color: palette.color }]}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, paddingVertical: 3, paddingHorizontal: 10 },
  text: { fontSize: 12, lineHeight: 16 },
});
