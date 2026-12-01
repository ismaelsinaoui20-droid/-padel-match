import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { PageHeader } from '@/components/page-header';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Glass } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, LEVELS, type Level } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

type Question = {
  text: string;
  group: 'fundamentals' | 'advanced';
  options: { label: string; points: number }[];
};

// Fundamentals = service, coups de base, jeu au filet, défense, placement (max 40 pts).
// Un joueur qui maîtrise tout ça mais n'a aucun coup d'attaque/expérience plafonne en P100.
const QUESTIONS: Question[] = [
  {
    text: 'Ton service est-il fiable ?',
    group: 'fundamentals',
    options: [
      { label: 'Je rate très souvent, même au service simple', points: 0 },
      { label: 'Je rate encore parfois', points: 2 },
      { label: 'Il passe la plupart du temps', points: 4 },
      { label: 'Il passe presque toujours et je le place bien', points: 6 },
      { label: 'Toujours fiable, je varie placement et effet', points: 8 },
    ],
  },
  {
    text: 'Sais-tu jouer un coup droit et un revers avec contrôle, pas juste taper fort ?',
    group: 'fundamentals',
    options: [
      { label: 'Non, je tape sans vraiment contrôler', points: 0 },
      { label: 'Je contrôle un peu mais pas toujours', points: 2 },
      { label: 'Je contrôle bien la direction la plupart du temps', points: 4 },
      { label: 'Je contrôle direction et profondeur', points: 6 },
      { label: 'Je varie aussi puissance, effet et profondeur à volonté', points: 8 },
    ],
  },
  {
    text: 'Es-tu à l\'aise au filet, à la volée et au smash, pour terminer un point ?',
    group: 'fundamentals',
    options: [
      { label: 'Je galère, je rate beaucoup', points: 0 },
      { label: 'Je m\'en sors un peu mais pas régulièrement', points: 2 },
      { label: 'Je suis assez solide la plupart du temps', points: 4 },
      { label: 'Solide et je varie les angles/placements', points: 6 },
      { label: 'Très solide, je ferme souvent le point', points: 8 },
    ],
  },
  {
    text: 'Quand tu es repoussé au fond ou lobé, sais-tu défendre efficacement (lob défensif, remise de vitre) ?',
    group: 'fundamentals',
    options: [
      { label: 'Je galère, je rate beaucoup ces situations', points: 0 },
      { label: 'Je m\'en sors avec difficulté', points: 2 },
      { label: 'Je m\'en sors bien la plupart du temps', points: 4 },
      { label: 'Je défends bien et je remets toujours avec contrôle', points: 6 },
      { label: 'Je défends très bien, c\'est rarement un problème pour moi', points: 8 },
    ],
  },
  {
    text: 'Sais-tu te placer correctement (filet/fond) et lire le jeu pour anticiper la balle adverse ?',
    group: 'fundamentals',
    options: [
      { label: 'Je ne sais pas trop où me mettre, je suis souvent surpris', points: 0 },
      { label: 'À peu près, mais souvent en retard', points: 2 },
      { label: 'Je me place bien et j\'anticipe parfois', points: 4 },
      { label: 'Je me place bien, j\'anticipe et je communique avec mon partenaire', points: 6 },
      { label: 'Je couvre aussi les espaces de mon partenaire en anticipant le jeu', points: 8 },
    ],
  },
  {
    text: "Connais-tu et utilises-tu la bandeja (coup d'attaque après une balle haute) ?",
    group: 'advanced',
    options: [
      { label: 'Je ne sais pas ce que c\'est', points: 0 },
      { label: "J'en ai entendu parler mais je ne la fais pas", points: 3 },
      { label: "J'essaie mais c'est rarement réussi", points: 6 },
      { label: 'Je la fais parfois et plutôt bien', points: 9 },
      { label: 'Je la fais régulièrement et bien', points: 12 },
    ],
  },
  {
    text: 'Et la víbora (la variante slicée de la bandeja) ?',
    group: 'advanced',
    options: [
      { label: 'Jamais entendu parler', points: 0 },
      { label: 'Je connais mais je ne la fais pas', points: 2 },
      { label: "J'essaie de temps en temps", points: 4 },
      { label: "J'arrive à la faire assez souvent", points: 7 },
      { label: "Oui, c'est un coup que je maîtrise", points: 9 },
    ],
  },
  {
    text: 'Quand la balle rebondit dans le fond (double vitre), arrives-tu à attaquer depuis cette position ?',
    group: 'advanced',
    options: [
      { label: 'Je galère juste pour la remettre', points: 0 },
      { label: 'Je la remets simplement, sans plus', points: 2 },
      { label: 'Je la remets toujours avec contrôle', points: 3 },
      { label: "J'arrive parfois à attaquer depuis cette position", points: 5 },
      { label: "J'attaque régulièrement et surprends l'adversaire", points: 7 },
    ],
  },
  {
    text: 'Et sur une balle qui part vers la vitre latérale, arrives-tu à attaquer ?',
    group: 'advanced',
    options: [
      { label: 'Je galère juste pour la remettre', points: 0 },
      { label: 'Je la remets simplement, sans plus', points: 2 },
      { label: 'Je la remets toujours avec contrôle', points: 3 },
      { label: "J'arrive parfois à attaquer depuis cette position", points: 4 },
      { label: "J'attaque régulièrement depuis cette position", points: 6 },
    ],
  },
  {
    text: "Sais-tu faire une chiquita ou jouer un contre-pied pour casser le rythme de l'adversaire ?",
    group: 'advanced',
    options: [
      { label: 'Non, je ne sais pas', points: 0 },
      { label: "J'essaie mais c'est rarement réussi", points: 2 },
      { label: 'Je la fais correctement de temps en temps', points: 4 },
      { label: 'Je la fais bien régulièrement', points: 5 },
      { label: "Oui, je l'utilise comme arme tactique", points: 7 },
    ],
  },
  {
    text: 'As-tu déjà joué en compétition ou en tournoi de padel ?',
    group: 'advanced',
    options: [
      { label: 'Jamais', points: 0 },
      { label: 'Quelques matchs amicaux engagés', points: 2 },
      { label: 'Oui, en tournoi amateur occasionnel', points: 5 },
      { label: 'Oui, régulièrement en tournoi amateur', points: 8 },
      { label: 'Oui, régulièrement en compétition classée', points: 10 },
    ],
  },
  {
    text: 'Depuis combien de temps et à quel rythme joues-tu au padel ?',
    group: 'advanced',
    options: [
      { label: 'Moins de 6 mois, occasionnellement', points: 0 },
      { label: '6 mois à 2 ans, quelques fois par mois', points: 2 },
      { label: '1 à 3 ans, environ 1 fois par semaine', points: 4 },
      { label: '3 à 5 ans, 2 à 3 fois par semaine', points: 7 },
      { label: 'Plus de 5 ans, pratique très régulière ou coaching suivi', points: 9 },
    ],
  },
];

// Score total /100 : fondamentaux (5 questions, 40 pts max) + coups d'attaque,
// jeu de vitres offensif, finesse, compétition et expérience (7 questions, 60 pts max).
// Sans coups d'attaque ni expérience compétitive, le score plafonne autour de 40 (P100) même
// avec des fondamentaux parfaits : ça évite de surestimer un joueur qui n'a "que" de bons coups de base.
const LEVEL_THRESHOLDS: { max: number; level: Level }[] = [
  { max: 14, level: 'P25' },
  { max: 29, level: 'P50' },
  { max: 56, level: 'P100' },
  { max: 74, level: 'P250' },
  { max: 89, level: 'P500' },
  { max: 100, level: 'P1000' },
];

function levelFromScore(score: number): Level {
  return (LEVEL_THRESHOLDS.find((t) => score <= t.max) ?? LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]).level;
}

const FUNDAMENTALS_MAX = QUESTIONS.filter((q) => q.group === 'fundamentals').reduce(
  (sum, q) => sum + q.options[q.options.length - 1].points,
  0
);
const ADVANCED_MAX = QUESTIONS.filter((q) => q.group === 'advanced').reduce(
  (sum, q) => sum + q.options[q.options.length - 1].points,
  0
);

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

/** Une barre segmentée : un segment par question. */
function ProgressBar({ step, total }: { step: number; total: number }) {
  const theme = useTheme();
  return (
    <View style={styles.progress}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            i < step && { backgroundColor: theme.primary },
            i === step && { backgroundColor: 'rgba(255,138,61,0.45)' },
          ]}
        />
      ))}
    </View>
  );
}

/** Barre de score avec son intitulé. */
function ScoreBar({ label, value, max }: { label: string; value: number; max: number }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.scoreLine}>
        <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1, fontSize: 13 }}>
          {label}
        </ThemedText>
        <ThemedText type="smallBold" style={{ fontSize: 13 }}>
          {value}/{max}
        </ThemedText>
      </View>
      <View style={styles.scoreTrack}>
        <View style={[styles.scoreFill, { width: `${(value / max) * 100}%`, backgroundColor: theme.primary }]} />
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const { token, refreshUser, signOut } = useAuth();
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isDone = step >= QUESTIONS.length;
  const fundamentalsScore = QUESTIONS.reduce(
    (sum, q, i) => (q.group === 'fundamentals' ? sum + (answers[i] ?? 0) : sum),
    0
  );
  const advancedScore = QUESTIONS.reduce(
    (sum, q, i) => (q.group === 'advanced' ? sum + (answers[i] ?? 0) : sum),
    0
  );
  const totalScore = fundamentalsScore + advancedScore;
  const estimatedLevel = isDone ? levelFromScore(totalScore) : null;

  function answer(points: number) {
    setAnswers((prev) => [...prev, points]);
    setStep((s) => s + 1);
  }

  /** Revient à la question d'avant en annulant la dernière réponse. */
  function goBack() {
    if (step === 0) return;
    setAnswers((prev) => prev.slice(0, -1));
    setStep((s) => s - 1);
  }

  async function handleConfirm() {
    if (!token || !estimatedLevel) return;
    setError(null);
    setIsSubmitting(true);
    try {
      await api.updateProfile(token, { level: estimatedLevel });
      await refreshUser();
      router.replace('/availability');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Mise à jour impossible');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <PageHeader
        eyebrow={isDone ? 'Résultat' : 'Ton niveau'}
        title={isDone ? 'Ton niveau :' : 'Quiz de'}
        accent={isDone ? (estimatedLevel ?? '') : 'niveau'}
        subtitle={
          isDone
            ? 'Estimé à partir de tes réponses. Il sert à te trouver des partenaires de ton niveau.'
            : 'Réponds honnêtement : on estime ton niveau réel pour te trouver des partenaires compatibles.'
        }
      />

      {!isDone ? (
        <>
          <ProgressBar step={step} total={QUESTIONS.length} />

          <Card style={styles.card}>
            <View style={styles.cardTop}>
              <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
                Question {step + 1} sur {QUESTIONS.length}
              </ThemedText>
              <Badge
                label={QUESTIONS[step].group === 'fundamentals' ? 'Fondamentaux' : 'Attaque & expérience'}
                tone={QUESTIONS[step].group === 'fundamentals' ? 'neutral' : 'primary'}
              />
            </View>
            <ThemedText style={styles.question}>{QUESTIONS[step].text}</ThemedText>

            <View style={styles.optionList}>
              {QUESTIONS[step].options.map((opt, i) => (
                <Pressable
                  key={opt.label}
                  onPress={() => answer(opt.points)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.option,
                    pressed && { borderColor: theme.primary, backgroundColor: 'rgba(255,138,61,0.1)', transform: [{ scale: 0.985 }] },
                  ]}
                >
                  <View style={styles.letter}>
                    <ThemedText type="smallBold" themeColor="textSecondary" style={{ fontSize: 13 }}>
                      {OPTION_LETTERS[i]}
                    </ThemedText>
                  </View>
                  <ThemedText style={styles.optionText}>{opt.label}</ThemedText>
                </Pressable>
              ))}
            </View>
          </Card>

          {step > 0 && (
            <PrimaryButton label="← Question précédente" variant="ghost" onPress={goBack} style={styles.ghost} />
          )}
        </>
      ) : (
        <Card style={styles.card}>
          <ThemedText type="eyebrow" themeColor="textSecondary" style={{ fontSize: 11 }}>
            Échelle des niveaux
          </ThemedText>
          <View style={styles.levels}>
            {LEVELS.map((lvl) => {
              const on = lvl === estimatedLevel;
              return (
                <View key={lvl} style={[styles.level, on && { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                  <ThemedText
                    type="smallBold"
                    style={{ fontSize: 13, color: on ? theme.textOnPrimary : theme.textSecondary }}
                  >
                    {lvl}
                  </ThemedText>
                </View>
              );
            })}
          </View>

          <ThemedText style={styles.total}>
            {totalScore}
            <ThemedText themeColor="textSecondary" style={{ fontSize: 20 }}>
              {' '}
              / 100
            </ThemedText>
          </ThemedText>

          <View style={{ gap: 14 }}>
            <ScoreBar label="Fondamentaux" value={fundamentalsScore} max={FUNDAMENTALS_MAX} />
            <ScoreBar label="Coups d'attaque, vitres et expérience" value={advancedScore} max={ADVANCED_MAX} />
          </View>

          {error && (
            <ThemedText themeColor="danger" type="small">
              {error}
            </ThemedText>
          )}

          <PrimaryButton
            label={isSubmitting ? 'Enregistrement...' : 'Continuer'}
            arrow
            onPress={handleConfirm}
            disabled={isSubmitting}
            style={styles.submit}
          />
          <PrimaryButton label="← Modifier ma dernière réponse" variant="ghost" onPress={goBack} />
        </Card>
      )}

      <Pressable
        onPress={async () => {
          await signOut();
          router.replace('/login');
        }}
        style={styles.logout}
      >
        <ThemedText type="link" themeColor="danger">
          Se déconnecter
        </ThemedText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 12, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  progress: { flexDirection: 'row', gap: 4, paddingHorizontal: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)' },
  card: { gap: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  question: { fontSize: 22, lineHeight: 29, fontWeight: '500', letterSpacing: -0.7 },
  optionList: { gap: 8, marginTop: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  letter: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Glass.line,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  optionText: { flex: 1, fontSize: 15, lineHeight: 21 },
  ghost: { alignSelf: 'center' },
  levels: { flexDirection: 'row', gap: 6 },
  level: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  total: { fontSize: 56, lineHeight: 62, fontWeight: '500', letterSpacing: -2.5, textAlign: 'center', marginVertical: 4 },
  scoreLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scoreTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  scoreFill: { height: 6, borderRadius: 3 },
  submit: { marginTop: 4 },
  logout: { alignSelf: 'center', marginTop: 8, padding: 8 },
});
