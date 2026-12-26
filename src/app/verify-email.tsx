import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AuthShell } from '@/components/auth-shell';
import { NoTranslate } from '@/components/no-translate';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/lib/auth-context';

/** Après l'inscription : le joueur entre le code reçu par email. */
export default function VerifyEmailScreen() {
  const { user, isLoading, verifyEmail, resendVerification, signOut } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  if (isLoading) return null;
  // Pas connecté, ou email confirmé : l'aiguillage choisit la bonne page.
  if (!user || user.isAdmin || user.emailVerified !== false) return <Redirect href="/start" />;

  async function run(action: () => Promise<void>) {
    setError(null);
    setInfo(null);
    setIsBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue, réessaie.');
    } finally {
      setIsBusy(false);
    }
  }

  function handleSubmit() {
    if (!code.trim()) {
      setError('Entre le code reçu par email.');
      return;
    }
    run(() => verifyEmail(code.trim()));
  }

  function handleResend() {
    run(async () => {
      const alreadyDone = await resendVerification();
      if (!alreadyDone) setInfo('Nouveau code envoyé.');
    });
  }

  async function handleWrongEmail() {
    router.replace('/register');
    await signOut();
  }

  return (
    <AuthShell
      eyebrow="Inscription"
      title="Confirme ton"
      accent="email"
      tagline="On t'envoie un code à 6 chiffres, valable 15 minutes. Il peut mettre quelques minutes."
    >
      <ThemedText type="small" themeColor="textSecondary">
        Adresse : <NoTranslate>{user.email}</NoTranslate>
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Rien reçu ? Regarde dans « Spam » ou « Courrier indésirable » (surtout sur Hotmail, Outlook et Yahoo). L'email vient de padelmatch30@gmail.com.
      </ThemedText>
      <TextField
        placeholder="Code à 6 chiffres"
        keyboardType="number-pad"
        value={code}
        onChangeText={setCode}
        onSubmitEditing={handleSubmit}
      />

      {error && (
        <ThemedText themeColor="danger" type="small">
          {error}
        </ThemedText>
      )}
      {info && <ThemedText type="small">{info}</ThemedText>}

      <PrimaryButton label={isBusy ? 'Un instant...' : 'Confirmer'} arrow onPress={handleSubmit} disabled={isBusy} />

      <View style={styles.links}>
        <Pressable onPress={handleResend} disabled={isBusy} accessibilityRole="button">
          <ThemedText type="smallBold" themeColor="primary">
            Renvoyer le code
          </ThemedText>
        </Pressable>
        <Pressable onPress={handleWrongEmail} disabled={isBusy} accessibilityRole="button">
          <ThemedText type="small" themeColor="textSecondary">
            Mauvaise adresse ?
          </ThemedText>
        </Pressable>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
