const { randomUUID } = require('crypto');
const prisma = require('./db');
const { toISODate } = require('./cycle');
const { isNight, toSlot, slotDate, slotTime } = require('./slots');

const MAX_GROUP_SIZE = 4;

const GROUP_INCLUDE = {
  members: { include: { user: { select: { id: true, name: true, isAdmin: true } } } },
  timeVotes: { include: { user: { select: { id: true, name: true } } } },
  courtBookingVotes: { include: { user: { select: { id: true, name: true } } } },
};

const WEEKDAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

function formatDateLabel(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  const weekday = WEEKDAY_LABELS[date.getDay()];
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${weekday} ${day}/${month}`;
}

/** Prévient les joueurs par email. Chargé à la demande : notifications.js a lui-même besoin de ce fichier. */
function notifyGroupFullLater(groupId) {
  require('./notifications').notifyGroupFull(groupId);
}

/** « Sam 26/12 à 17:00 », ou « Nuit du 26 au 27/12 à 00:30 » pour un match après minuit. */
function formatMatchDate(date, time) {
  if (!time) return formatDateLabel(date);
  if (!isNight(time)) return `${formatDateLabel(date)} à ${time}`;
  const next = new Date(`${date}T00:00:00`);
  next.setDate(next.getDate() + 1);
  const [, month, day] = toISODate(next).split('-');
  return `Nuit du ${date.slice(8)} au ${day}/${month} à ${time}`;
}

/** Une seule modification des groupes à la fois : deux joueurs ne peuvent pas prendre la même dernière place. */
function withGroupsLocked(fn) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261226)`;
      return fn(tx);
    },
    { maxWait: 15000, timeout: 30000 }
  );
}

async function deleteGroups(tx, ids) {
  if (!ids.length) return;
  const where = { groupId: { in: ids } };
  await tx.message.deleteMany({ where });
  await tx.timeVote.deleteMany({ where });
  await tx.courtBookingVote.deleteMany({ where });
  await tx.matchGroupMember.deleteMany({ where });
  await tx.matchGroup.deleteMany({ where: { id: { in: ids } } });
}

/** Retire un joueur de groupes encore ouverts (chargés avec leurs membres). Un groupe qui se vide est effacé. */
async function leaveOpenGroups(tx, userId, groups) {
  // Un binôme s'inscrit à deux : si l'un part, l'autre ne peut pas rester seul.
  const gone = groups.filter((g) => g.members.length <= (g.isDuo ? 2 : 1)).map((g) => g.id);
  await deleteGroups(tx, gone);
  const others = groups.map((g) => g.id).filter((id) => !gone.includes(id));
  if (!others.length) return;
  await tx.timeVote.deleteMany({ where: { userId, groupId: { in: others } } });
  await tx.courtBookingVote.deleteMany({ where: { userId, groupId: { in: others } } });
  await tx.matchGroupMember.deleteMany({ where: { userId, groupId: { in: others } } });
}

/**
 * Le groupe a ses 4 joueurs. Son horaire est déjà connu : le match est fixé tout de suite, et ses joueurs
 * quittent leurs autres groupes ouverts du même jour (un seul match par jour, comme avant).
 */
async function completeGroup(tx, groupId) {
  const group = await tx.matchGroup.findUniqueOrThrow({ where: { id: groupId }, include: { members: true } });
  await tx.matchGroup.update({
    where: { id: groupId },
    data: group.time ? { status: 'CONFIRMED', confirmedTime: group.time } : { status: 'FULL' },
  });
  await tx.message.create({
    data: {
      groupId,
      userId: null,
      content: group.time
        ? `Le match est fixé : ${formatMatchDate(group.date, group.time)}. N'oubliez pas de réserver un terrain !`
        : "N'oubliez pas de réserver un terrain ! Mettez-vous d'accord !",
    },
  });
  if (!group.time) return;

  for (const { userId } of group.members) {
    const others = await tx.matchGroup.findMany({
      where: { id: { not: groupId }, date: group.date, status: 'OPEN', members: { some: { userId } } },
      include: { members: true },
    });
    await leaveOpenGroups(tx, userId, others);
  }
}

/** Ajout d'un joueur à un groupe précis, par l'admin. */
async function addMemberToGroup(groupId, userId) {
  const becameFull = await withGroupsLocked(async (tx) => {
    const group = await tx.matchGroup.findUniqueOrThrow({ where: { id: groupId }, include: { members: true } });
    if (group.members.some((m) => m.userId === userId)) return false;
    if (group.members.length >= MAX_GROUP_SIZE) throw new Error('Group is already full');

    await tx.matchGroupMember.create({ data: { groupId, userId } });
    if (group.status !== 'OPEN' || group.members.length + 1 < MAX_GROUP_SIZE) return false;
    await completeGroup(tx, groupId);
    return true;
  });
  if (becameFull) notifyGroupFullLater(groupId);
}

/**
 * Inscrit un joueur seul, ou un binôme, dans un groupe par créneau : un groupe ouvert du même niveau,
 * de la même région et du même horaire s'il y en a un, sinon un nouveau.
 */
async function joinSlots({ userIds, level, region, slots, blocked }) {
  const isDuo = userIds.length === 2;

  const completed = await withGroupsLocked(async (tx) => {
    const mine = await tx.matchGroup.findMany({
      where: { members: { some: { userId: { in: userIds } } } },
      include: { members: true },
    });

    // Un joueur seul quitte les groupes ouverts dont il a décoché l'horaire.
    if (!isDuo) {
      const dropped = mine.filter((g) => !g.isDuo && g.status === 'OPEN' && !(g.time && slots.includes(toSlot(g.date, g.time))));
      await leaveOpenGroups(tx, userIds[0], dropped);
    }

    const busyDates = new Set(mine.filter((g) => g.status !== 'OPEN').map((g) => g.date));
    const joined = new Set(
      mine
        .filter((g) => g.time && g.isDuo === isDuo && userIds.every((id) => g.members.some((m) => m.userId === id)))
        .map((g) => toSlot(g.date, g.time))
    );
    const wanted = slots.filter((s) => !busyDates.has(slotDate(s)) && !joined.has(s));
    if (!wanted.length) return [];

    const candidates = await tx.matchGroup.findMany({
      where: {
        level,
        region,
        isDuo,
        status: 'OPEN',
        time: { not: null },
        date: { in: [...new Set(wanted.map(slotDate))] },
        // Jamais avec un joueur bloqué (ou qui a bloqué), ni deux fois dans le même groupe.
        members: { none: { userId: { in: [...blocked, ...userIds] } } },
      },
      include: { members: true },
      orderBy: { createdAt: 'asc' },
    });

    const newGroups = [];
    const newMembers = [];
    const full = [];
    const takenDates = new Set();
    for (const slot of wanted) {
      const date = slotDate(slot);
      if (takenDates.has(date)) continue;
      const found = candidates.find(
        (g) => toSlot(g.date, g.time) === slot && g.members.length + userIds.length <= MAX_GROUP_SIZE
      );
      const id = found ? found.id : randomUUID();
      if (!found) newGroups.push({ id, level, region, date, time: slotTime(slot), isDuo });
      newMembers.push(...userIds.map((userId) => ({ groupId: id, userId })));
      if (found && found.members.length + userIds.length === MAX_GROUP_SIZE) {
        full.push(id);
        takenDates.add(date);
      }
    }

    await tx.matchGroup.createMany({ data: newGroups });
    await tx.matchGroupMember.createMany({ data: newMembers });
    for (const id of full) await completeGroup(tx, id);
    return full;
  });

  completed.forEach(notifyGroupFullLater);
}

module.exports = { MAX_GROUP_SIZE, GROUP_INCLUDE, formatDateLabel, formatMatchDate, addMemberToGroup, joinSlots };
