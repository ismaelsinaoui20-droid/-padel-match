import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/auth-shell';
import { PasswordInput } from '@/components/password-input';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/lib/auth-context';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    try {
      await signUp(name.trim(), email.trim(), password);
      router.replace('/start');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Inscription impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Inscription"
      title="Rejoins le"
      accent="terrain"
      tagline="Crée ton profil joueur en 30 secondes, on s'occupe de trouver tes partenaires."
    >
      <TextField placeholder="Nom et prénom" value={name} onChangeText={setName} />
      <TextField placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <PasswordInput placeholder="Mot de passe" value={password} onChangeText={setPassword} />

      {error && (
        <ThemedText themeColor="danger" type="small">
          {error}
        </ThemedText>
      )}

      <PrimaryButton label={isSubmitting ? 'Création...' : 'Créer mon compte'} arrow onPress={handleSubmit} disabled={isSubmitting} />

      <View style={styles.links}>
        <ThemedText type="small" themeColor="textSecondary">
          Déjà un compte ?
        </ThemedText>
        <Link href="/login">
          <ThemedText type="smallBold" themeColor="primary">
            Connecte-toi
          </ThemedText>
        </Link>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 },
});
