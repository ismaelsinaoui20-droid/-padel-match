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
import { isNightTime } from '@/lib/is-past';

const PERIODS = [
  { label: 'Matin', has: (t: string) => t >= '06:00' && t < '12:00' },
  { label: 'Après-midi', has: (t: string) => t >= '12:00' && t < '18:00' },
  { label: 'Soir', has: (t: string) => t >= '18:00' },
  { label: 'Après minuit', has: isNightTime },
];

/** Les jours cochés, et pour chacun ses horaires. */
type Choice = Record<string, string[]>;

export default function AvailabilityScreen() {
  const { token, refreshUser } = useAuth();
  const theme = useTheme();
  const [cycleDates, setCycleDates] = useState<CycleDate[]>([]);
  const [isLoadingCycle, setIsLoadingCycle] = useState(true);
  const [choice, setChoice] = useState<Choice>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    // Le profil vient du serveur : celui gardé en mémoire peut manquer ou dater au moment où la page s'ouvre.
    Promise.all([api.getCycle(token), api.getMe(token)])
      .then(([res, me]) => {
        // On remet ce que le joueur avait choisi, sans les horaires passés entre-temps.
        const saved: Choice = {};
        for (const { date, times } of res.dates) {
          const mine = times.filter((t) => me.availableSlots.includes(`${date} ${t}`));
          if (mine.length) saved[date] = mine;
        }
        setCycleDates(res.dates);
        setChoice(saved);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Chargement impossible'))
      .finally(() => setIsLoadingCycle(false));
  }, [token]);

  const chosenDays = cycleDates.filter((d) => choice[d.date]);
  const slots = chosenDays.flatMap((d) => choice[d.date].map((t) => `${d.date} ${t}`));

  function toggleDay(date: string) {
    setError(null);
    setChoice((prev) => {
      const { [date]: times, ...rest } = prev;
      return times ? rest : { ...prev, [date]: [] };
    });
  }

  function toggleTime(date: string, time: string) {
    setError(null);
    setChoice((prev) => {
      const times = prev[date] ?? [];
      return { ...prev, [date]: times.includes(time) ? times.filter((t) => t !== time) : [...times, time] };
    });
  }

  /** Met les horaires d'un jour sur tous les autres jours cochés (sauf ceux déjà passés aujourd'hui). */
  function copyToAll(from: string) {
    setError(null);
    setChoice((prev) => Object.fromEntries(chosenDays.map((d) => [d.date, d.times.filter((t) => prev[from].includes(t))])));
  }

  async function handleSubmit() {
    if (!token) return;
    if (chosenDays.length === 0) {
      setError('Choisis au moins un jour');
      return;
    }
    const missing = chosenDays.find((d) => choice[d.date].length === 0);
    if (missing) {
      setError(`Choisis au moins un horaire pour ${missing.label}`);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await api.updateProfile(token, { availableSlots: slots });
      await refreshUser();
      await api.findMatch(token);
      router.replace('/matching');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mise à jour impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow="Cycle de 2 semaines"
        title="Tes"
        accent="disponibilités"
        subtitle="Choisis tes jours, puis toutes les heures où tu peux jouer. Plus tu en coches, plus vite tu trouves un groupe. Tout est réinitialisé au début de chaque nouveau cycle de 2 semaines."
      />

      {isLoadingCycle ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : (
        <View style={styles.grid}>
          {cycleDates.map(({ date, label }) => {
            const selected = date in choice;
            return (
              <Pressable
                key={date}
                onPress={() => toggleDay(date)}
                accessibilityRole="checkbox"
                aria-checked={selected}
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

      {chosenDays.map(({ date, label, times }) => (
        <View key={date} style={styles.dayCard}>
          <View style={styles.dayCardHead}>
            <ThemedText style={styles.dayLabel}>{label}</ThemedText>
            {chosenDays.length > 1 && choice[date].length > 0 && (
              <Pressable onPress={() => copyToAll(date)} accessibilityRole="button" hitSlop={8}>
                <ThemedText type="small" style={{ color: theme.primary }}>
                  Copier sur tous mes jours
                </ThemedText>
              </Pressable>
            )}
          </View>
          {PERIODS.map((period) => {
            const periodTimes = times.filter(period.has);
            if (!periodTimes.length) return null;
            return (
              <View key={period.label} style={{ gap: 6 }}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.period}>
                  {period.label}
                </ThemedText>
                <View style={styles.times}>
                  {periodTimes.map((time) => {
                    const selected = choice[date].includes(time);
                    return (
                      <Pressable
                        key={time}
                        onPress={() => toggleTime(date, time)}
                        accessibilityRole="checkbox"
                        accessibilityLabel={`${label} à ${time}`}
                        aria-checked={selected}
                        style={({ pressed }) => [
                          styles.time,
                          selected && { borderColor: theme.primary, backgroundColor: theme.primary },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <ThemedText style={[styles.timeText, selected && { color: theme.textOnPrimary }]}>{time}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      ))}

      {!isLoadingCycle && (
        <ThemedText themeColor="textSecondary" style={styles.counter}>
          {slots.length === 0
            ? "Aucun horaire choisi pour l'instant."
            : `${slots.length} horaire${slots.length > 1 ? 's' : ''} choisi${slots.length > 1 ? 's' : ''}. Chaque horaire peut te donner un match.`}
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
  dayCard: { gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: Glass.line, backgroundColor: Glass.card },
  dayCardHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  period: { fontSize: 13 },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  time: {
    minWidth: 72,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Glass.line,
  },
  timeText: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
  counter: { paddingHorizontal: 4, fontSize: 14 },
  submit: { marginTop: 4 },
});
