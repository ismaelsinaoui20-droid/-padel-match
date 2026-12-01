import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: 'solid' | 'outline' | 'ghost' | 'danger';
  /** Flèche dans un rond à droite (style CTA landing). */
  arrow?: boolean;
};

export function PrimaryButton({ label, onPress, disabled, style, variant = 'solid', arrow }: PrimaryButtonProps) {
  const theme = useTheme();
  const solid = variant === 'solid';

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        solid && [{ backgroundColor: theme.primary }, styles.glow],
        variant === 'outline' && {
          backgroundColor: 'rgba(255,255,255,0.04)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.18)',
        },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        variant === 'danger' && {
          backgroundColor: 'rgba(255,92,122,0.12)',
          borderWidth: 1,
          borderColor: 'rgba(255,92,122,0.5)',
        },
        pressed && !disabled && { transform: [{ scale: 0.97 }], opacity: 0.9 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      <ThemedText type="smallBold" style={[styles.label, { color: solid ? theme.textOnPrimary : variant === 'danger' ? theme.danger : theme.text }]}>
        {label}
      </ThemedText>
      {arrow && (
        <View style={[styles.arrow, { backgroundColor: solid ? theme.textOnPrimary : theme.primary }]}>
          <ThemedText
            style={{ color: solid ? theme.primary : theme.textOnPrimary, fontSize: 14, lineHeight: 16, fontWeight: '700' }}
          >
            →
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    gap: Spacing.two,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: Spacing.four,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: Platform.select({
    web: { boxShadow: '0 10px 40px -8px rgba(255,138,61,0.45)' },
    default: {
      shadowColor: '#FF8A3D',
      shadowOpacity: 0.4,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
  }) as ViewStyle,
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.2 },
  arrow: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
