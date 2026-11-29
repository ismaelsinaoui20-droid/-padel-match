import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { DisplayFont, Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const fieldStyle = {
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.1)',
  borderRadius: 16,
  paddingVertical: 15,
  paddingHorizontal: 18,
  fontSize: 16,
  backgroundColor: Glass.field,
  fontFamily: DisplayFont,
} as const;

export function TextField({ style, ...rest }: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      style={[styles.input, { color: theme.text }, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({ input: fieldStyle });
