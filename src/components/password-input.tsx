import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fieldStyle } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function PasswordInput({ style, ...rest }: TextInputProps) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrapper}>
      <TextInput
        style={[fieldStyle, { color: theme.text, paddingRight: 72 }, style]}
        placeholderTextColor={theme.textSecondary}
        secureTextEntry={!visible}
        {...rest}
      />
      <Pressable onPress={() => setVisible((v) => !v)} style={styles.toggle}>
        <ThemedText type="smallBold" themeColor="primary">
          {visible ? 'Cacher' : 'Voir'}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'relative', justifyContent: 'center' },
  toggle: { position: 'absolute', right: Spacing.three },
});
