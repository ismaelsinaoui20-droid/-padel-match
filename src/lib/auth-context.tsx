import { router } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { api, API_URL, setBannedHandler, type User } from '@/lib/api';
import { storage } from '@/lib/storage';

const TOKEN_KEY = 'padel-match-token';
const USER_KEY = 'padel-match-user';

/** Dernier profil connu, gardé sur l'appareil pour ouvrir l'app sans attendre le serveur. */
async function readCachedUser(): Promise<User | null> {
  try {
    const raw = await storage.getItemAsync(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

/** On ne garde que les champs utiles à l'affichage, jamais un code de réinitialisation. */
function cacheUser(u: User) {
  const { id, name, email, age, region, level, availableDates, isAdmin, isBanned, banReason, emailNotifications, emailVerified } = u;
  const kept: User = { id, name, email, age, region, level, availableDates, isAdmin, isBanned, banReason, emailNotifications, emailVerified };
  return storage.setItemAsync(USER_KEY, JSON.stringify(kept)).catch(() => {});
}

type AuthContextValue = {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  verifyEmail: (code: string) => Promise<void>;
  /** Renvoie vrai si l'email est finalement déjà confirmé. */
  resendVerification: () => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Vrai dès que l'utilisateur se connecte ou se déconnecte : la vérification du démarrage ne doit plus rien changer.
  const sessionChanged = useRef(false);

  useEffect(() => {
    (async () => {
      const storedToken = await storage.getItemAsync(TOKEN_KEY);
      if (!storedToken) {
        setIsLoading(false);
        // Réveille le serveur pendant que le visiteur regarde l'accueil : la connexion sera plus rapide.
        fetch(`${API_URL}/health`).catch(() => {});
        return;
      }

      // Profil déjà connu : on ouvre l'app tout de suite, le serveur confirme ensuite.
      const cached = await readCachedUser();
      if (cached) {
        setToken(storedToken);
        setUser(cached);
        setIsLoading(false);
      }
      try {
        const me = await api.getMe(storedToken);
        if (sessionChanged.current) return;
        setToken(storedToken);
        setUser(me);
      } catch (e) {
        // Seul un refus du serveur déconnecte ; une coupure réseau ou un serveur lent, non.
        if ((e as { status?: number }).status === 401 && !sessionChanged.current) {
          await storage.deleteItemAsync(TOKEN_KEY);
          await storage.deleteItemAsync(USER_KEY);
          setToken(null);
          setUser(null);
          // L'app était déjà ouverte avec le profil gardé : on ramène à la connexion.
          if (cached) router.replace('/login');
        }
      }
      setIsLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (token && user) cacheUser(user);
  }, [token, user]);

  // Si le serveur dit « compte banni » pendant l'utilisation, on recharge le profil : l'écran de bannissement apparaît.
  // Pareil pour « email non confirmé », qui ramène à la page du code.
  useEffect(() => {
    if (!token) return;
    setBannedHandler(() => {
      api
        .getMe(token)
        .then((me) => {
          setUser(me);
          if (me.emailVerified === false && !me.isAdmin) router.replace('/verify-email');
        })
        .catch(() => {});
    });
    return () => setBannedHandler(null);
  }, [token]);

  async function signIn(email: string, password: string) {
    const { token: newToken, user: newUser } = await api.login(email, password);
    sessionChanged.current = true;
    await storage.setItemAsync(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    return newUser;
  }

  async function signUp(name: string, email: string, password: string) {
    const { token: newToken, user: newUser } = await api.register(name, email, password);
    sessionChanged.current = true;
    await storage.setItemAsync(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
  }

  async function verifyEmail(code: string) {
    if (!token) return;
    const res = await api.verifyEmail(token, code);
    setUser(res.user);
  }

  async function resendVerification() {
    if (!token) return false;
    const res = await api.resendVerification(token);
    setUser(res.user);
    return res.user.emailVerified === true;
  }

  async function resetPassword(email: string, code: string, newPassword: string) {
    const { token: newToken, user: newUser } = await api.resetPassword(email, code, newPassword);
    sessionChanged.current = true;
    await storage.setItemAsync(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
  }

  async function signOut() {
    sessionChanged.current = true;
    await storage.deleteItemAsync(TOKEN_KEY);
    await storage.deleteItemAsync(USER_KEY);
    setToken(null);
    setUser(null);
  }

  async function refreshUser() {
    if (!token) return;
    setUser(await api.getMe(token));
  }

  return (
    <AuthContext.Provider
      value={{ token, user, isLoading, signIn, signUp, verifyEmail, resendVerification, signOut, refreshUser, resetPassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
