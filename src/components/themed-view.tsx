import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
  type?: ThemeColor;
};

/** Transparent par défaut : le fond ambiant est posé une seule fois dans _layout. */
export function ThemedView({ style, lightColor, darkColor, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return (
    <View
      style={[type ? { backgroundColor: theme[type] } : { backgroundColor: 'transparent' }, style]}
      {...otherProps}
    />
  );
}
