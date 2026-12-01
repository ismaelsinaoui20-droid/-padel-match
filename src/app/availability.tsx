import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PageHeader } from '@/components/page-header';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, type CycleDate } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function AvailabilityScreen() {
  const { token, user, refreshUser } = useAuth();
  const theme = useTheme();
  const [cycleDates, setCycleDates] = useState<CycleDate[]>([]);
  const [isLoadingCycle, setIsLoadingCycle] = useState(true);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    api.getCycle(token).then((res) => {
      setCycleDates(res.dates);
      const validDates = res.dates.map((d) => d.date);
      setAvailableDates((user?.availableDates ?? []).filter((d) => validDates.includes(d)));
      setIsLoadingCycle(false);
    });
  }, [token]);

  async function handleSubmit() {
    if (!token) return;
    if (availableDates.length === 0) {
      setError('Choisis au moins une date de disponibilité');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await api.updateProfile(token, { availableDates });
      await refreshUser();
      await api.findMatch(token);
      router.replace('/matching');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mise à jour impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  const count = availableDates.length;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow="Cycle de 2 semaines"
        title="Tes"
        accent="disponibilités"
        subtitle="Choisis les dates où tu peux jouer. Tout est réinitialisé au début de chaque nouveau cycle de 2 semaines."
      />

      {isLoadingCycle ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : (
        <View style={styles.grid}>
          {cycleDates.map(({ date, label }) => {
            const selected = availableDates.includes(date);
            return (
              <Pressable
                key={date}
                onPress={() => {
                  setError(null);
                  setAvailableDates((prev) => toggle(prev, date));
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
                style={({ pressed }) => [
                  styles.day,
                  selected && { borderColor: theme.primary, backgroundColor: 'rgba(255,138,61,0.12)' },
                  pressed && { opacity: 0.8, transform: [{ scale: 0.97 }] },
                ]}
              >
                <ThemedText style={[styles.dayLabel, selected && { color: theme.primary }]}>{label}</ThemedText>
                <View style={[styles.check, selected && { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                  {selected && (
                    <ThemedText style={{ color: theme.textOnPrimary, fontSize: 13, lineHeight: 15, fontWeight: '800' }}>
                      ✓
                    </ThemedText>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {!isLoadingCycle && (
        <ThemedText themeColor="textSecondary" style={styles.counter}>
          {count === 0 ? 'Aucune date choisie pour l\'instant.' : `${count} date${count > 1 ? 's' : ''} choisie${count > 1 ? 's' : ''}.`}
        </ThemedText>
      )}

      {error && (
        <ThemedText themeColor="danger" type="small" style={styles.counter}>
          {error}
        </ThemedText>
      )}

      <PrimaryButton
        label={isSubmitting ? 'Enregistrement...' : 'Trouver des partenaires'}
        arrow
        onPress={handleSubmit}
        disabled={isSubmitting || isLoadingCycle}
        style={styles.submit}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 12, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  loading: { paddingVertical: 40, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  day: {
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: 130,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  dayLabel: { fontSize: 18, lineHeight: 24, fontWeight: '500', letterSpacing: -0.5 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  counter: { paddingHorizontal: 4, fontSize: 14 },
  submit: { marginTop: 4 },
});
