import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Flèche de retour : page précédente, ou l'accueil si on est arrivé directement sur cette page. */
export function BackButton() {
  const theme = useTheme();

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Retour"
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] }]}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="m15 18-6-6 6-6" stroke={theme.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
