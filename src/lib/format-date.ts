import { isNightTime } from '@/lib/is-past';

const WEEKDAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function formatDateLabel(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  const weekday = WEEKDAY_LABELS[date.getDay()];
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday} ${day}/${month}`;
}

/** « Sam 26/12 à 17:00 », ou « Nuit du 26 au 27/12 à 00:30 » pour un match après minuit. */
export function formatMatchDate(date: string, time: string | null): string {
  if (!time) return formatDateLabel(date);
  if (!isNightTime(time)) return `${formatDateLabel(date)} à ${time}`;
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + 1);
  const day = String(next.getDate()).padStart(2, '0');
  const month = String(next.getMonth() + 1).padStart(2, '0');
  return `Nuit du ${date.slice(8)} au ${day}/${month} à ${time}`;
}

/** Heure locale HH:MM d'un horodatage ISO. */
export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Jour d'un horodatage ISO : « Aujourd'hui », « Hier », sinon « Sam 28/11 ». */
export function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  today.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Hier';
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return formatDateLabel(local);
}
