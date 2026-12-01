import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { NoTranslate } from '@/components/no-translate';
import { PageHeader } from '@/components/page-header';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDayLabel } from '@/lib/format-date';

type Report = {
  id: string;
  reason: string;
  createdAt: string;
  reportedUser: { id: string; name: string; email: string; isBanned: boolean };
  user: { id: string; name: string };
};

export default function AdminReportsScreen() {
  const { token } = useAuth();
  const theme = useTheme();
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [banned, setBanned] = useState<Set<string>>(new Set());
  const [confirmTarget, setConfirmTarget] = useState<{ id: string; name: string; reason: string } | null>(null);
  const [isBanning, setIsBanning] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      api
        .getAdminReports(token)
        .then((res) => {
          setReports(res.reports);
          setBanned(new Set(res.reports.filter((r) => r.reportedUser.isBanned).map((r) => r.reportedUser.id)));
          setLoadFailed(false);
        })
        .catch(() => setLoadFailed(true))
        .finally(() => setIsLoading(false));
    }, [token])
  );

  async function executeBan() {
    if (!token || !confirmTarget) return;
    setIsBanning(true);
    try {
      await api.banPlayer(token, confirmTarget.id, confirmTarget.reason);
      setBanned((prev) => new Set([...prev, confirmTarget.id]));
      setConfirmTarget(null);
    } catch (e) {
      setConfirmTarget(null);
    } finally {
      setIsBanning(false);
    }
  }

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  const pending = reports.filter((r) => !banned.has(r.reportedUser.id)).length;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={reports}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <PageHeader
            eyebrow="Administration"
            title="Joueurs"
            accent="signalés"
            subtitle={`${reports.length} signalement${reports.length > 1 ? 's' : ''}, dont ${pending} à traiter.`}
          />
        }
        ListEmptyComponent={
          loadFailed ? (
            <EmptyState emoji="⚠️" text="Impossible de charger les signalements pour le moment." />
          ) : (
            <EmptyState emoji="✅" text="Aucun signalement pour l'instant." />
          )
        }
        renderItem={({ item: r }) => {
          const isBanned = banned.has(r.reportedUser.id);
          return (
            <View style={styles.card}>
              <View style={styles.top}>
                <Avatar id={r.reportedUser.id} name={r.reportedUser.name} size={46} />
                <View style={styles.body}>
                  <ThemedText numberOfLines={1} style={styles.name}>
                    <NoTranslate>{r.reportedUser.name}</NoTranslate>
                  </ThemedText>
                  <ThemedText numberOfLines={1} themeColor="textSecondary" style={styles.email}>
                    {r.reportedUser.email}
                  </ThemedText>
                </View>
                <Badge label={isBanned ? 'Banni' : 'À traiter'} tone={isBanned ? 'danger' : 'accent'} />
              </View>

              <View style={styles.reason}>
                <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
                  Motif du signalement
                </ThemedText>
                <ThemedText style={{ fontSize: 15, lineHeight: 21 }}>{r.reason}</ThemedText>
              </View>

              <ThemedText themeColor="textSecondary" style={styles.reporter}>
                Signalé par <NoTranslate>{r.user.name}</NoTranslate> · {formatDayLabel(r.createdAt)}
              </ThemedText>

              {!isBanned && (
                <PrimaryButton
                  label="Bannir le joueur"
                  variant="danger"
                  onPress={() => setConfirmTarget({ id: r.reportedUser.id, name: r.reportedUser.name, reason: r.reason })}
                />
              )}
            </View>
          );
        }}
      />

      <Modal visible={!!confirmTarget} transparent animationType="fade" onRequestClose={() => setConfirmTarget(null)}>
        <Pressable style={styles.overlay} onPress={() => setConfirmTarget(null)}>
          <Pressable style={styles.dialog} onPress={() => {}}>
            <ThemedText type="eyebrow" style={{ color: theme.danger }}>
              Action définitive
            </ThemedText>
            <ThemedText style={styles.dialogTitle}>Bannir le joueur</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.dialogMsg}>
              Veux-tu vraiment bannir{' '}
              <ThemedText type="smallBold">
                <NoTranslate>{confirmTarget?.name ?? ''}</NoTranslate>
              </ThemedText>{' '}
              ? Il n'aura plus accès à l'application.
            </ThemedText>
            <View style={styles.dialogBtns}>
              <PrimaryButton label="Annuler" variant="outline" onPress={() => setConfirmTarget(null)} style={styles.dialogBtn} />
              <PrimaryButton
                label={isBanning ? '...' : 'Oui, bannir'}
                variant="danger"
                onPress={executeBan}
                disabled={isBanning}
                style={styles.dialogBtn}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 12, gap: 10, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.4 },
  email: { fontSize: 13, lineHeight: 18 },
  reason: { gap: 4, padding: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)' },
  reporter: { fontSize: 13 },

  overlay: { flex: 1, backgroundColor: 'rgba(3,8,20,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: {
    width: '100%',
    maxWidth: 360,
    gap: 8,
    padding: 22,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: '#11213F',
  },
  dialogTitle: { fontSize: 24, lineHeight: 28, fontWeight: '500', letterSpacing: -0.8 },
  dialogMsg: { fontSize: 15, lineHeight: 22, marginBottom: 8 },
  dialogBtns: { flexDirection: 'row', gap: 8 },
  dialogBtn: { flex: 1 },
});
