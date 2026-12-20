import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/auth-shell';
import { PasswordInput } from '@/components/password-input';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/lib/auth-context';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await signIn(email.trim(), password);
      router.replace('/start');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell eyebrow="Connexion" title="Content de te" accent="revoir" tagline="Retrouve tes groupes et tes messages.">
      <TextField placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <PasswordInput placeholder="Mot de passe" value={password} onChangeText={setPassword} />

      {error && (
        <ThemedText themeColor="danger" type="small">
          {error}
        </ThemedText>
      )}

      <PrimaryButton label={isSubmitting ? 'Connexion...' : 'Se connecter'} arrow onPress={handleSubmit} disabled={isSubmitting} />

      <View style={styles.links}>
        <Link href="/forgot-password">
          <ThemedText type="small" themeColor="textSecondary">
            Mot de passe oublié ?
          </ThemedText>
        </Link>
        <Link href="/register">
          <ThemedText type="smallBold" themeColor="primary">
            Créer un compte
          </ThemedText>
        </Link>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
