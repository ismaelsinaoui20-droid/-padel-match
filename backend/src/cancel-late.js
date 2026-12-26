const cron = require('node-cron');
const prisma = require('./db');
const { TIMES, cancelMoment, hasStarted } = require('./slots');
const { withGroupsLocked } = require('./group-helpers');
const { notifyMatchCancelled } = require('./notifications');

/** Annule les groupes encore incomplets une heure avant leur horaire, et prévient leurs joueurs par email. */
async function cancelLateGroups(now = new Date()) {
  const isLate = (g) => cancelMoment(g.date, g.time) <= now;
  const where = { status: 'OPEN', time: { not: null } };
  // Première lecture sans verrou : la plupart du temps, il n'y a rien à annuler.
  if (!(await prisma.matchGroup.findMany({ where })).some(isLate)) return;

  const cancelled = await withGroupsLocked(async (tx) => {
    const late = (await tx.matchGroup.findMany({ where })).filter(isLate);
    await tx.matchGroup.updateMany({ where: { id: { in: late.map((g) => g.id) } }, data: { status: 'CANCELLED' } });
    return late;
  });
  // Après l'heure du match (serveur resté éteint), un email n'aurait plus de sens.
  // Envoi sans attendre : la page « Mes groupes » n'a pas à patienter.
  cancelled.filter((g) => !hasStarted(g, now)).forEach((g) => notifyMatchCancelled(g.id));
}

async function run(retry = true) {
  try {
    await cancelLateGroups();
  } catch (err) {
    console.error('[annulation]', err);
    if (retry) setTimeout(() => run(false), 60000).unref();
  }
}

/**
 * Une vérification une heure avant chaque horaire proposé, pas chaque minute :
 * la base de données peut ainsi se mettre en veille entre deux et ne consomme pas son quota gratuit.
 */
function scheduleCancellations() {
  for (const time of TIMES) {
    const [hour, minute] = time.split(':').map(Number);
    cron.schedule(`${minute} ${(hour + 23) % 24} * * *`, () => run(), { timezone: 'Africa/Tunis' });
  }
  run(); // au démarrage : rattrape une vérification manquée pendant un redémarrage
}

module.exports = { cancelLateGroups, scheduleCancellations };
