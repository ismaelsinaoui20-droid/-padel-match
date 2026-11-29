import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

const AVATAR_COLORS = ['#C6FF3D', '#FF7A3D', '#6FD3FF', '#B79CFF', '#FFD166', '#5EEAD4'];

/** Même joueur, même couleur partout. */
function colorFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ id, name, size = 30 }: { id: string; name: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colorFor(id), alignItems: 'center', justifyContent: 'center' }}>
      <ThemedText style={{ color: '#0A1200', fontSize: size * 0.42, lineHeight: size * 0.52, fontWeight: '700' }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </ThemedText>
    </View>
  );
}
