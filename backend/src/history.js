const prisma = require('./db');

/** Résumé d'un groupe, tel qu'il est gardé dans l'historique. */
function toHistory(group) {
  return {
    id: group.id,
    level: group.level,
    region: group.region,
    date: group.date,
    isDuo: group.isDuo,
    status: group.status,
    confirmedTime: group.confirmedTime,
    courtBooked: group.courtBooked,
    playerNames: group.members.map((m) => m.user.name),
    createdAt: group.createdAt,
  };
}

/** Sans les groupes encore ouverts ni annulés : il y en a un par horaire coché, ils rempliraient le bilan pour rien. */
async function currentGroups(db) {
  const groups = await db.matchGroup.findMany({
    where: { NOT: { status: { in: ['OPEN', 'CANCELLED'] }, time: { not: null } } },
    include: { members: { include: { user: { select: { name: true } } } } },
  });
  return groups.map(toHistory);
}

/** Copie tous les groupes dans l'historique. À appeler avant de les effacer. */
async function archiveGroups(db) {
  await db.matchHistory.createMany({ data: await currentGroups(db), skipDuplicates: true });
}

/** Groupes archivés et groupes en cours, du plus récent au plus ancien. */
async function loadHistory() {
  const [archived, current] = await Promise.all([prisma.matchHistory.findMany(), currentGroups(prisma)]);
  const byId = new Map([...archived, ...current].map((g) => [g.id, g]));
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date));
}

module.exports = { archiveGroups, loadHistory };
