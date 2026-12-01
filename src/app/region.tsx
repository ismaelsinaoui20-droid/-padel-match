import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { PageHeader } from '@/components/page-header';
import { PrimaryButton } from '@/components/primary-button';
import { fieldStyle, TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { COUNTRIES } from '@/constants/countries';
import { citiesForCountry } from '@/constants/cities';
import { TUNISIA_GOVERNORATES } from '@/constants/regions';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type Step = 'country' | 'city' | 'confirm';

const STEPS: Step[] = ['country', 'city', 'confirm'];

/** Une barre segmentée : pays → ville → âge. */
function StepBar({ step }: { step: Step }) {
  const theme = useTheme();
  const current = STEPS.indexOf(step);
  return (
    <View style={styles.stepBar}>
      {STEPS.map((s, i) => (
        <View
          key={s}
          style={[
            styles.segment,
            i < current && { backgroundColor: theme.primary },
            i === current && { backgroundColor: 'rgba(255,138,61,0.45)' },
          ]}
        />
      ))}
    </View>
  );
}

/** Une ligne de liste (pays ou ville) avec un chevron à droite. */
function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] }]}
    >
      <ThemedText style={styles.rowText}>{label}</ThemedText>
      <ThemedText themeColor="textSecondary" style={{ fontSize: 20, lineHeight: 22 }}>
        ›
      </ThemedText>
    </Pressable>
  );
}

export default function RegionScreen() {
  const { token, user, refreshUser } = useAuth();
  const theme = useTheme();
  const { fromAccount } = useLocalSearchParams<{ fromAccount?: string }>();
  const isFromAccount = fromAccount === '1';
  const [step, setStep] = useState<Step>('country');
  const [filter, setFilter] = useState('');
  const [country, setCountry] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [age, setAge] = useState(user?.age != null ? String(user.age) : '');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const region = city;

  const filteredCountries = COUNTRIES.filter((c) => c.toLowerCase().includes(filter.trim().toLowerCase()));
  const cities = useMemo(() => {
    if (!country) return [];
    return country === 'Tunisie' ? TUNISIA_GOVERNORATES : citiesForCountry(country);
  }, [country]);

  function selectCountry(value: string) {
    setCountry(value);
    setFilter('');
    setStep('city');
  }

  async function selectCity(value: string) {
    setCity(value);
    if (isFromAccount) {
      if (!token) return;
      await api.updateProfile(token, { region: value });
      await refreshUser();
      router.replace('/account');
      return;
    }
    setStep('confirm');
  }

  function goBack() {
    if (step === 'confirm') {
      setStep('city');
      setCity(null);
    } else {
      setStep('country');
      setCountry(null);
      setCity(null);
    }
  }

  async function handleSubmit() {
    if (!token || !region) return;
    const ageNumber = Number(age);
    if (!age || !Number.isInteger(ageNumber) || ageNumber < 0 || ageNumber > 120) {
      setError('Renseigne un âge valide');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await api.updateProfile(token, { region, age: ageNumber });
      await refreshUser();
      router.replace('/profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mise à jour impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  const subtitle =
    step === 'country'
      ? "Sélectionne ton pays puis ta ville pour qu'on te propose des partenaires près de toi."
      : step === 'city'
        ? 'Choisis maintenant ta ville.'
        : 'Dernière chose : ton âge, pour te trouver des partenaires de ta génération.';

  const header = (
    <>
      <PageHeader eyebrow={isFromAccount ? 'Mon compte' : 'Pour commencer'} title="Ta" accent="région" subtitle={subtitle} />
      {!isFromAccount && <StepBar step={step} />}
    </>
  );

  if (step === 'confirm') {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {header}
        <Card style={styles.card}>
          <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
            Ta ville
          </ThemedText>
          <View style={styles.cityLine}>
            <ThemedText style={[styles.city, { color: theme.primary }]}>{region}</ThemedText>
            <Badge label={country ?? ''} />
          </View>
          <PrimaryButton label="Modifier la ville" variant="ghost" onPress={goBack} style={styles.ghost} />

          <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11, marginTop: 4 }}>
            Ton âge
          </ThemedText>
          <TextInput
            style={[fieldStyle, { color: theme.text }]}
            placeholder="Ex : 27"
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            value={age}
            onChangeText={setAge}
          />

          {error && (
            <ThemedText themeColor="danger" type="small">
              {error}
            </ThemedText>
          )}

          <PrimaryButton
            label={isSubmitting ? 'Enregistrement...' : 'Continuer'}
            arrow
            onPress={handleSubmit}
            disabled={isSubmitting}
            style={styles.submit}
          />
        </Card>
      </ScrollView>
    );
  }

  const isCountryStep = step === 'country';

  return (
    <FlatList
      data={isCountryStep ? filteredCountries : cities}
      keyExtractor={(item) => item}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <>
          {header}
          {isCountryStep ? (
            <TextField
              placeholder="Filtrer la liste des pays..."
              value={filter}
              onChangeText={setFilter}
              style={styles.search}
            />
          ) : (
            <View style={styles.cityHead}>
              <Badge label={country ?? ''} tone="primary" />
              <PrimaryButton label="← Changer de pays" variant="ghost" onPress={goBack} style={styles.ghost} />
            </View>
          )}
        </>
      }
      ListEmptyComponent={
        <ThemedText themeColor="textSecondary" style={styles.empty}>
          Aucun résultat.
        </ThemedText>
      }
      renderItem={({ item }) => (
        <Row label={item} onPress={() => (isCountryStep ? selectCountry(item) : selectCity(item))} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 8, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  stepBar: { flexDirection: 'row', gap: 4, paddingHorizontal: 4, marginBottom: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)' },
  search: { marginBottom: 4, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 18 },
  cityHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: Glass.card,
  },
  rowText: { flex: 1, fontSize: 16, lineHeight: 22 },
  empty: { textAlign: 'center', paddingVertical: 30 },
  card: { gap: 12 },
  cityLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  city: { fontSize: 34, lineHeight: 40, fontWeight: '500', letterSpacing: -1.5 },
  ghost: { alignSelf: 'flex-start', minHeight: 40, paddingVertical: 8, paddingHorizontal: 12 },
  submit: { marginTop: 4 },
});
