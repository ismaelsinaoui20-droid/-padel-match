import { router } from 'expo-router';
import { useState } from 'react';

import { AuthShell } from '@/components/auth-shell';
import { PasswordInput } from '@/components/password-input';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/lib/auth-context';

export default function AdminLoginScreen() {
  const { signIn, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    try {
      const user = await signIn(email.trim(), password);
      if (!user.isAdmin) {
        await signOut();
        setError('Identifiants administrateur invalides.');
        return;
      }
      router.replace('/admin');
    } catch {
      setError('Identifiants administrateur invalides.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Administration"
      title="Espace"
      accent="admin"
      tagline="Accès réservé à l'équipe Padel Match."
    >
      <TextField
        placeholder="Email administrateur"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <PasswordInput placeholder="Mot de passe" value={password} onChangeText={setPassword} />

      {error && (
        <ThemedText themeColor="danger" type="small">
          {error}
        </ThemedText>
      )}

      <PrimaryButton
        label={isSubmitting ? 'Connexion...' : 'Se connecter'}
        arrow
        onPress={handleSubmit}
        disabled={isSubmitting}
      />
    </AuthShell>
  );
}
