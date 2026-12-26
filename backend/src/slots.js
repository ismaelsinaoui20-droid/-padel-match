const { getCycleDates, getUpcomingCycleDates } = require('./cycle');

/**
 * Horaires proposés pour chaque jour. Une partie dure 1h30.
 * Pour ajouter ou enlever un horaire, il suffit de changer cette liste.
 * Ceux d'avant 6h appartiennent à la nuit qui SUIT le jour choisi : « samedi 00:30 » se joue dimanche à 00:30.
 */
const TIMES = ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30', '17:00', '18:30', '20:00', '21:30', '23:00', '00:30', '02:00'];

const isNight = (time) => time < '06:00';

/** Un créneau s'écrit « 2026-12-26 17:00 ». */
const toSlot = (date, time) => `${date} ${time}`;
const slotDate = (slot) => slot.slice(0, 10);
const slotTime = (slot) => slot.slice(11);

/** Moment exact du début du match (la Tunisie est toute l'année à UTC+1). */
function startOf(date, time) {
  const start = new Date(`${date}T${time}:00+01:00`);
  if (isNight(time)) start.setUTCDate(start.getUTCDate() + 1);
  return start;
}

/** Une heure avant le début : un groupe encore incomplet à ce moment est annulé. */
function cancelMoment(date, time) {
  return new Date(startOf(date, time).getTime() - 60 * 60 * 1000);
}

/** Horaires encore possibles pour une date : ni à moins d'une heure, ni après la remise à zéro du cycle. */
function timesFor(date, now = new Date()) {
  const lastDate = getCycleDates(now).dates.at(-1);
  return TIMES.filter((time) => cancelMoment(date, time) > now && !(date === lastDate && isNight(time)));
}

/** Tous les créneaux qu'un joueur peut choisir en ce moment. */
function getUpcomingSlots(now = new Date()) {
  return getUpcomingCycleDates(now).dates.flatMap((date) => timesFor(date, now).map((time) => toSlot(date, time)));
}

/** Le match (ou le jour, pour un ancien groupe sans horaire) est passé. */
function hasStarted(group, now = new Date()) {
  return startOf(group.date, group.confirmedTime ?? group.time ?? '23:59') <= now;
}

module.exports = { TIMES, isNight, toSlot, slotDate, slotTime, timesFor, getUpcomingSlots, cancelMoment, hasStarted };
