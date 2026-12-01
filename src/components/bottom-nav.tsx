import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { UnreadBadge } from '@/components/unread-badge';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const LINE_BREAK = String.fromCharCode(10);

type TabKey ='groups' | 'players' | 'messages' | 'saved' | 'account';

const TABS: { key: TabKey; label: string; href: string }[] = [
  { key: 'groups', label: 'Groupes', href: '/matching' },
  { key: 'players', label: 'Joueurs', href: '/search-player' },
  { key: 'messages', label: 'Messages', href: '/messages' },
  { key: 'saved', label: 'Joueurs enregistrés', href: '/saved-players' },
  { key: 'account', label: 'Compte', href: '/account' },
];

/** Écran → onglet actif. Les écrans absents de cette table n'affichent pas la barre. */
const ROUTE_TAB: Record<string, TabKey> = {
  '/matching': 'groups',
  '/duo': 'groups',
  '/search-player': 'players',
  '/messages': 'messages',
  '/account': 'account',
  '/saved-players': 'saved',
};

function Icon({ name, color }: { name: TabKey; color: string }) {
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {name === 'groups' && (
        <>
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx={9} cy={7} r={4} {...p} />
          <Path d="M22 21v-2a4 4 0 0 0-3-3.87" {...p} />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" {...p} />
        </>
      )}
      {name === 'players' && (
        <>
          <Circle cx={11} cy={11} r={8} {...p} />
          <Path d="m21 21-4.3-4.3" {...p} />
        </>
      )}
      {name === 'messages' && <Path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" {...p} />}
      {name === 'saved' && <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" {...p} />}
      {name === 'account' && (
        <>
          <Path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" {...p} />
          <Circle cx={12} cy={7} r={4} {...p} />
        </>
      )}
    </Svg>
  );
}

export function BottomNav() {
  const theme = useTheme();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { token, user } = useAuth();
  const [unread, setUnread] = useState(0);

  const active = ROUTE_TAB[pathname];
  const visible = Boolean(token && user && !user.isAdmin && active);

  useEffect(() => {
    if (!visible || !token) return;
    let alive = true;
    const load = () =>
      api
        .getUnreadDmCount(token)
        .then((r) => alive && setUnread(r.count))
        .catch(() => {});
    load();
    const id = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [visible, token, pathname]);

  if (!visible) return null;

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {TABS.map((tab) => {
          const on = tab.key === active;
          const color = on ? theme.textOnPrimary : theme.textSecondary;
          return (
            <Pressable
              key={tab.key}
              onPress={() => !on && router.replace(tab.href as never)}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              style={({ pressed }) => [
                styles.item,
                on && { backgroundColor: theme.primary },
                pressed && { opacity: 0.75, transform: [{ scale: 0.96 }] },
              ]}
            >
              <View>
                <Icon name={tab.key} color={color} />
                {tab.key === 'messages' && unread > 0 && (
                  <View style={styles.badge}>
                    <UnreadBadge count={unread} />
                  </View>
                )}
              </View>
              {on && (
                <ThemedText
                  type="smallBold"
                  numberOfLines={2}
                  style={[{ color, fontSize: 13 }, tab.key === 'saved' && styles.labelTwoLines]}
                >
                  {/* « Joueurs enregistrés » est trop long pour une ligne : on le coupe en deux. */}
                  {tab.key === 'saved' ? tab.label.replace(' ', LINE_BREAK) : tab.label}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { alignItems: 'center', paddingTop: 6, paddingHorizontal: 12 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 440,
    padding: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: 'rgba(17,33,63,0.92)',
    ...Platform.select({
      web: { boxShadow: '0 20px 50px -12px rgba(0,0,0,0.8)', backdropFilter: 'blur(18px)' } as object,
      default: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
    }),
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  labelTwoLines: { fontSize: 11, lineHeight: 13, textAlign: 'center' },
  badge: { position: 'absolute', top: -8, right: -10 },
});
