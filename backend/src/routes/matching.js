const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { getUpcomingCycleDates } = require('../cycle');
const { GROUP_INCLUDE, formatDateLabel, addMemberToGroup, addDuoToGroup } = require('../group-helpers');
const { notifyDuoInvite, notifyDuoReply } = require('../notifications');
const { limiter } = require('../security');
const { blockedIds, isBlocked } = require('../blocks');

const router = express.Router();

// Chaque invitation envoie un email : on évite qu'un joueur en inonde un autre.
const inviteLimiter = limiter({ minutes: 60, limit: 20, key: (req) => req.userId });

async function countUnread(groupId, userId, since) {
  const notMe = { OR: [{ userId: { not: userId } }, { userId: null }] };

  const [messages, timeVotes, courtVotes] = await Promise.all([
    prisma.message.count({ where: { groupId, createdAt: { gt: since }, ...notMe } }),
    prisma.timeVote.count({ where: { groupId, createdAt: { gt: since }, userId: { not: userId } } }),
    prisma.courtBookingVote.count({ where: { groupId, createdAt: { gt: since }, userId: { not: userId } } }),
  ]);

  return messages + timeVotes + courtVotes;
}

async function loadGroup(groupId, userId) {
  const group = await prisma.matchGroup.findUnique({
    where: { id: groupId },
    include: GROUP_INCLUDE,
  });
  if (!group || !userId) return { ...group, unreadCount: 0 };

  const membership = await prisma.matchGroupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
  const unreadCount = membership ? await countUnread(groupId, userId, membership.lastReadAt) : 0;
  return { ...group, unreadCount };
}

async function loadUserGroups(userId) {
  const memberships = await prisma.matchGroupMember.findMany({
    where: { userId },
    include: { group: { include: GROUP_INCLUDE } },
    orderBy: { joinedAt: 'asc' },
  });

  return Promise.all(
    memberships.map(async (m) => {
      const unreadCount = await countUnread(m.groupId, userId, m.lastReadAt);
      return { ...m.group, unreadCount };
    })
  );
}

router.get('/cycle', requireAuth, async (req, res) => {
  const { cycleStart, dates } = getUpcomingCycleDates();
  res.json({ cycleStart, dates: dates.map((date) => ({ date, label: formatDateLabel(date) })) });
});

router.get('/status', requireAuth, async (req, res) => {
  const groups = await loadUserGroups(req.userId);
  res.json({ groups });
});

router.post('/find', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user.level || !user.region || !user.availableDates.length) {
    return res.status(400).json({ error: 'Complete your profile (region, level and available dates) before matching' });
  }

  const { dates: validDates } = getUpcomingCycleDates();
  const activeDates = user.availableDates.filter((d) => validDates.includes(d));

  const existingMemberships = await prisma.matchGroupMember.findMany({
    where: { userId: user.id },
    include: { group: true },
  });
  // Un binôme à une date passée n'est plus affiché : il ne bloque plus la recherche solo.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
  if (existingMemberships.some((m) => m.group.isDuo && m.group.date >= today)) {
    return res.status(400).json({ error: 'Tu es déjà inscrit en binôme, la recherche solo est désactivée' });
  }

  const groupsById = new Map();
  for (const m of existingMemberships) {
    groupsById.set(m.groupId, await loadGroup(m.groupId, user.id));
  }
  const coveredDates = new Set([...groupsById.values()].map((g) => g.date));

  // Jamais dans le même groupe qu'un joueur bloqué (ou qui l'a bloqué).
  const blocked = await blockedIds(user.id);

  for (const date of activeDates) {
    if (coveredDates.has(date)) continue;

    let group = await prisma.matchGroup.findFirst({
      where: {
        level: user.level,
        region: user.region,
        date,
        status: 'OPEN',
        isDuo: false,
        members: { none: { userId: { in: blocked } } },
      },
    });

    if (!group) {
      group = await prisma.matchGroup.create({ data: { level: user.level, region: user.region, date, isDuo: false } });
    }

    await addMemberToGroup(group.id, user.id);

    groupsById.set(group.id, await loadGroup(group.id, user.id));
    coveredDates.add(date);
  }

  res.json({ groups: [...groupsById.values()] });
});

// ── Binôme : une invitation, que l'autre joueur accepte ou refuse ─────────────────────────────

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Transforme les HttpError en réponse propre ; toute autre erreur reste une 500 notée dans les logs. */
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error('[matching]', err);
    res.status(500).json({ error: 'Une erreur est survenue, réessaie dans un instant.' });
  }
};

const PLAYER_SELECT = { id: true, name: true, level: true, region: true };

function formatInvite(invite) {
  return {
    id: invite.id,
    status: invite.status,
    createdAt: invite.createdAt,
    respondedAt: invite.respondedAt,
    from: invite.from,
    to: invite.to,
  };
}

const profileComplete = (u) => Boolean(u.level && u.region && u.availableDates.length);

/** Dates où les deux joueurs sont libres (parmi les dates à venir du cycle). */
function commonDates(a, b) {
  const { dates } = getUpcomingCycleDates();
  return a.availableDates.filter((d) => dates.includes(d) && b.availableDates.includes(d));
}

/** Inscrit les deux joueurs en binôme dans un groupe par date commune, et renvoie les groupes de `viewerId`. */
async function registerDuoPair(user, partner, viewerId) {
  const activeDates = commonDates(user, partner);
  if (!activeDates.length) {
    throw new HttpError(400, 'Aucune date commune disponible avec ton binôme');
  }

  const existingMemberships = await prisma.matchGroupMember.findMany({
    where: { userId: { in: [user.id, partner.id] } },
    include: { group: true },
  });

  // Une date est couverte seulement si les DEUX sont déjà dans le MÊME groupe pour cette date.
  const userGroupIds = new Set(existingMemberships.filter((m) => m.userId === user.id).map((m) => m.groupId));
  const sharedGroupIds = new Set(
    existingMemberships.filter((m) => m.userId === partner.id && userGroupIds.has(m.groupId)).map((m) => m.groupId)
  );
  const coveredDates = new Set(existingMemberships.filter((m) => sharedGroupIds.has(m.groupId)).map((m) => m.group.date));

  const groupsById = new Map();
  for (const m of existingMemberships) {
    if (sharedGroupIds.has(m.groupId) && !groupsById.has(m.groupId)) {
      groupsById.set(m.groupId, await loadGroup(m.groupId, viewerId));
    }
  }

  const blocked = [...(await blockedIds(user.id)), ...(await blockedIds(partner.id))];

  for (const date of activeDates) {
    if (coveredDates.has(date)) continue;

    let group = await prisma.matchGroup.findFirst({
      where: {
        level: user.level,
        region: user.region,
        date,
        status: 'OPEN',
        isDuo: true,
        members: { none: { userId: { in: blocked } } },
      },
    });
    if (!group) {
      group = await prisma.matchGroup.create({ data: { level: user.level, region: user.region, date, isDuo: true } });
    }

    await addDuoToGroup(group.id, user.id, partner.id);

    groupsById.set(group.id, await loadGroup(group.id, viewerId));
    coveredDates.add(date);
  }

  return [...groupsById.values()];
}

/** Envoie une invitation à jouer en binôme. Rien n'est créé tant que l'autre joueur n'a pas accepté. */
router.post(
  '/duo-invites',
  requireAuth,
  inviteLimiter,
  handle(async (req, res) => {
    const { partnerId } = req.body;
    if (typeof partnerId !== 'string' || !partnerId || partnerId === req.userId) {
      throw new HttpError(400, 'A valid partnerId is required');
    }

    const [user, partner] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.userId } }),
      prisma.user.findUnique({ where: { id: partnerId } }),
    ]);
    const reachable = partner && !partner.isAdmin && !partner.isBanned && partner.emailVerified;
    if (!reachable || (await isBlocked(user.id, partner.id))) {
      throw new HttpError(404, 'Partner not found');
    }
    if (!profileComplete(user)) {
      throw new HttpError(400, 'Complète ton profil (région, niveau et dates disponibles) avant d’inviter quelqu’un.');
    }
    if (!partner.level || !partner.region) {
      throw new HttpError(400, `${partner.name} n’a pas encore renseigné son niveau et sa région.`);
    }
    if (user.level !== partner.level || user.region !== partner.region) {
      throw new HttpError(400, 'Toi et ton binôme devez avoir le même niveau et la même région');
    }
    // Si l'autre a déjà choisi ses dates, il faut au moins une date en commun.
    if (partner.availableDates.length && !commonDates(user, partner).length) {
      throw new HttpError(400, 'Aucune date commune disponible avec ton binôme');
    }

    const pending = await prisma.duoInvite.findFirst({
      where: {
        status: 'PENDING',
        OR: [
          { fromId: user.id, toId: partner.id },
          { fromId: partner.id, toId: user.id },
        ],
      },
    });
    if (pending) {
      throw new HttpError(
        400,
        pending.fromId === partner.id
          ? `${partner.name} t’a déjà invité : accepte son invitation dans tes messages.`
          : `Tu as déjà invité ${partner.name} : l’invitation attend sa réponse.`
      );
    }

    const invite = await prisma.duoInvite.create({
      data: { fromId: user.id, toId: partner.id },
      include: { from: { select: PLAYER_SELECT }, to: { select: PLAYER_SELECT } },
    });
    notifyDuoInvite(invite.id); // email, sans attendre : un échec d'envoi ne bloque pas l'invitation
    res.status(201).json({ invite: formatInvite(invite) });
  })
);

/** Invitations reçues en attente, et invitations envoyées (avec leur statut). */
router.get(
  '/duo-invites',
  requireAuth,
  handle(async (req, res) => {
    const include = { from: { select: PLAYER_SELECT }, to: { select: PLAYER_SELECT } };
    const [received, sent] = await Promise.all([
      prisma.duoInvite.findMany({ where: { toId: req.userId, status: 'PENDING' }, include, orderBy: { createdAt: 'desc' } }),
      prisma.duoInvite.findMany({ where: { fromId: req.userId }, include, orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    res.json({ received: received.map(formatInvite), sent: sent.map(formatInvite) });
  })
);

router.post(
  '/duo-invites/:id/accept',
  requireAuth,
  handle(async (req, res) => {
    const invite = await prisma.duoInvite.findUnique({ where: { id: req.params.id } });
    if (!invite || invite.toId !== req.userId) throw new HttpError(404, 'Invitation introuvable');
    if (invite.status !== 'PENDING') throw new HttpError(409, 'Cette invitation n’est plus en attente.');

    const [inviter, me] = await Promise.all([
      prisma.user.findUnique({ where: { id: invite.fromId } }),
      prisma.user.findUnique({ where: { id: req.userId } }),
    ]);
    if (!inviter || inviter.isBanned) throw new HttpError(404, 'Ce joueur n’est plus disponible.');
    if (!me.level || !me.region || !me.availableDates.length) {
      throw new HttpError(400, 'Complète ton profil (région, niveau et dates disponibles) avant d’accepter.');
    }
    if (!profileComplete(inviter)) {
      throw new HttpError(400, `${inviter.name} n’a plus de dates disponibles : demande-lui de les remettre.`);
    }
    if (me.level !== inviter.level || me.region !== inviter.region) {
      throw new HttpError(400, 'Vous n’avez plus le même niveau ou la même région.');
    }
    if (!commonDates(inviter, me).length) {
      throw new HttpError(400, 'Vous n’avez plus aucune date commune. Mets à jour tes disponibilités, puis réessaie.');
    }

    // On « réserve » la réponse d'abord : si deux appuis arrivent en même temps, un seul passe.
    const claimed = await prisma.duoInvite.updateMany({
      where: { id: invite.id, toId: req.userId, status: 'PENDING' },
      data: { status: 'ACCEPTED', respondedAt: new Date() },
    });
    if (claimed.count === 0) throw new HttpError(409, 'Cette invitation n’est plus en attente.');

    try {
      const groups = await registerDuoPair(inviter, me, me.id);
      notifyDuoReply(invite.id, true);
      res.json({ groups });
    } catch (err) {
      await prisma.duoInvite.update({ where: { id: invite.id }, data: { status: 'PENDING', respondedAt: null } });
      throw err;
    }
  })
);

router.post(
  '/duo-invites/:id/decline',
  requireAuth,
  handle(async (req, res) => {
    const done = await prisma.duoInvite.updateMany({
      where: { id: req.params.id, toId: req.userId, status: 'PENDING' },
      data: { status: 'DECLINED', respondedAt: new Date() },
    });
    if (done.count === 0) throw new HttpError(404, 'Invitation introuvable ou déjà traitée.');
    notifyDuoReply(req.params.id, false);
    res.json({ ok: true });
  })
);

router.post(
  '/duo-invites/:id/cancel',
  requireAuth,
  handle(async (req, res) => {
    const done = await prisma.duoInvite.updateMany({
      where: { id: req.params.id, fromId: req.userId, status: 'PENDING' },
      data: { status: 'CANCELLED', respondedAt: new Date() },
    });
    if (done.count === 0) throw new HttpError(404, 'Invitation introuvable ou déjà traitée.');
    res.json({ ok: true });
  })
);

module.exports = router;
