import { Platform, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { DisplayFont, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: 'solid' | 'outline';
};

export function PrimaryButton({ label, onPress, disabled, style, variant = 'solid' }: PrimaryButtonProps) {
  const theme = useTheme();
  const isOutline = variant === 'outline';

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        isOutline
          ? { backgroundColor: 'transparent', borderWidth: 2, borderColor: theme.primary }
          : [{ backgroundColor: theme.primary }, styles.glow],
        pressed && !disabled && { transform: [{ scale: 0.97 }], opacity: 0.92 },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      <ThemedText
        type="smallBold"
        style={[styles.label, { color: isOutline ? theme.primary : theme.textOnPrimary }]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 14,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: Platform.select({
    web: { boxShadow: '0 6px 24px rgba(198,255,61,0.28)' },
    default: {
      shadowColor: '#C6FF3D',
      shadowOpacity: 0.35,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
  }) as ViewStyle,
  label: {
    fontFamily: DisplayFont,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    fontStyle: 'italic',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
