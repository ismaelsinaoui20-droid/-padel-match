import type { MatchGroup } from '@/lib/api';

/** Avant 6h, l'horaire appartient à la nuit qui suit le jour choisi. */
export const isNightTime = (time: string) => time < '06:00';

/** Un groupe disparaît de « Mes groupes » : complet, à la fin du jour ; annulé, à la fin du jour aussi ; pas encore complet, dès que son horaire est passé. */
export function isExpiredGroup(group: Pick<MatchGroup, 'date' | 'time' | 'status'>): boolean {
  if (group.time && (group.status === 'OPEN' || isNightTime(group.time))) return isMatchPast(group.date, group.time);
  return isMatchPast(group.date, '23:59');
}

export function isMatchPast(date: string, time: string | null): boolean {
  if (!time) return false;
  const start = new Date(`${date}T${time}:00`);
  if (isNightTime(time)) start.setDate(start.getDate() + 1);
  return start.getTime() < Date.now();
}
