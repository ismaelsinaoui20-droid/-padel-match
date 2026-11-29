import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { View } from 'react-native';

import { Ambient } from '@/components/ambient';
import { BackButton } from '@/components/back-button';
import { BottomNav } from '@/components/bottom-nav';
import { Colors, DisplayFont } from '@/constants/theme';
import { AuthProvider } from '@/lib/auth-context';

export default function RootLayout() {
  const theme = Colors.dark;

  const navTheme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      primary: theme.primary,
      background: 'transparent',
      card: 'transparent',
      border: 'transparent',
      text: theme.text,
    },
  };

  // Écran avec en-tête, titre et flèche de retour.
  const titled = (title: string) => ({ headerShown: true, title });
  // Écrans racines (barre du bas / accueil admin) : en-tête sans flèche.
  const root = (title: string) => ({ headerShown: true, title, headerLeft: () => null });

  return (
    <ThemeProvider value={navTheme}>
      <AuthProvider>
        <View style={{ flex: 1, backgroundColor: theme.background }}>
          <Ambient />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
              headerStyle: { backgroundColor: 'rgba(7,11,20,0.85)' },
              headerTintColor: theme.text,
              headerShadowVisible: false,
              headerTitleStyle: { fontFamily: DisplayFont, fontWeight: '600' },
              headerBackVisible: false,
              headerLeft: () => <BackButton />,
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="welcome" />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
            <Stack.Screen name="admin-login" options={titled('Connexion administrateur')} />
            <Stack.Screen name="forgot-password" options={titled('Mot de passe oublié')} />
            <Stack.Screen name="reset-password" options={titled('Réinitialisation')} />
            <Stack.Screen name="new-password" options={titled('Nouveau mot de passe')} />
            <Stack.Screen name="region" options={titled('Ta région')} />
            <Stack.Screen name="profile" options={titled('Mon profil')} />
            <Stack.Screen name="account" options={root('Mon compte')} />
            <Stack.Screen name="admin" options={root('Administration')} />
            <Stack.Screen name="admin-groups" options={titled('Tous les groupes')} />
            <Stack.Screen name="admin-players" options={titled('Tous les joueurs')} />
            <Stack.Screen name="admin-banned" options={titled('Joueurs bannis')} />
            <Stack.Screen name="admin-reports" options={titled('Joueurs signalés')} />
            <Stack.Screen name="availability" options={titled('Disponibilités')} />
            <Stack.Screen name="duo" options={titled('Binôme')} />
            <Stack.Screen name="matching" options={root('Recherche de partenaires')} />
            <Stack.Screen name="chat/[groupId]" options={titled('Groupe')} />
            <Stack.Screen name="saved-players" options={titled('Joueurs enregistrés')} />
            <Stack.Screen name="search-player" options={root('Rechercher un joueur')} />
            <Stack.Screen name="messages" options={root('Messages privés')} />
            <Stack.Screen name="dm/[userId]" options={titled('Discussion privée')} />
          </Stack>
          <BottomNav />
        </View>
      </AuthProvider>
    </ThemeProvider>
  );
}
