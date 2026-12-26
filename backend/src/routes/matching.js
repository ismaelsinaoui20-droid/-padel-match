const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { getUpcomingCycleDates } = require('../cycle');
const { timesFor, getUpcomingSlots, hasStarted } = require('../slots');
const { GROUP_INCLUDE, formatDateLabel, joinSlots } = require('../group-helpers');
const { notifyDuoInvite, notifyDuoReply } = require('../notifications');
const { cancelLateGroups } = require('../cancel-late');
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

async function loadUserGroups(userId) {
  const memberships = await prisma.matchGroupMember.findMany({
    where: { userId },
    include: { group: { include: GROUP_INCLUDE } },
    orderBy: { joinedAt: 'asc' },
  });

  return Promise.all(
    memberships.map(async (m) => {
      // Le chat n'ouvre qu'à 4 joueurs : rien à compter avant (un joueur peut avoir des dizaines de groupes ouverts).
      const unreadCount = ['OPEN', 'CANCELLED'].includes(m.group.status) ? 0 : await countUnread(m.groupId, userId, m.lastReadAt);
      return { ...m.group, unreadCount };
    })
  );
}

router.get('/cycle', requireAuth, async (req, res) => {
  const { cycleStart, dates } = getUpcomingCycleDates();
  const days = dates.map((date) => ({ date, label: formatDateLabel(date), times: timesFor(date) }));
  res.json({ cycleStart, dates: days.filter((d) => d.times.length) });
});

router.get('/status', requireAuth, async (req, res) => {
  await cancelLateGroups();
  res.json({ groups: await loadUserGroups(req.userId) });
});

/** Créneaux d'un joueur qui sont encore à venir. */
function upcomingSlotsOf(user) {
  const valid = getUpcomingSlots();
  return valid.filter((slot) => user.availableSlots.includes(slot));
}

router.post('/find', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  const slots = upcomingSlotsOf(user);
  if (!user.level || !user.region || !slots.length) {
    return res.status(400).json({ error: 'Complète ton profil (région, niveau, jours et horaires) avant de chercher.' });
  }

  // Un binôme dont le match est passé n'est plus affiché : il ne bloque plus la recherche solo.
  const duoGroups = await prisma.matchGroup.findMany({ where: { isDuo: true, status: { not: 'CANCELLED' }, members: { some: { userId: user.id } } } });
  if (duoGroups.some((g) => !hasStarted(g))) {
    return res.status(400).json({ error: 'Tu es déjà inscrit en binôme, la recherche solo est désactivée' });
  }

  await joinSlots({
    userIds: [user.id],
    level: user.level,
    region: user.region,
    slots,
    blocked: await blockedIds(user.id),
  });
  res.json({ groups: await loadUserGroups(user.id) });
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

const profileComplete = (u) => Boolean(u.level && u.region && upcomingSlotsOf(u).length);

/** Créneaux à venir où les deux joueurs sont libres. */
function commonSlots(a, b) {
  return upcomingSlotsOf(a).filter((slot) => b.availableSlots.includes(slot));
}

/** Inscrit les deux joueurs en binôme dans un groupe par créneau commun, et renvoie les groupes de `viewerId`. */
async function registerDuoPair(user, partner, viewerId) {
  const slots = commonSlots(user, partner);
  if (!slots.length) {
    throw new HttpError(400, 'Aucun horaire en commun avec ton binôme');
  }

  await joinSlots({
    userIds: [user.id, partner.id],
    level: user.level,
    region: user.region,
    slots,
    blocked: [...(await blockedIds(user.id)), ...(await blockedIds(partner.id))],
  });

  const groups = await loadUserGroups(viewerId);
  const together = groups.filter((g) => g.isDuo && g.status !== 'CANCELLED' && !hasStarted(g) && g.members.some((m) => m.userId === (viewerId === user.id ? partner.id : user.id)));
  if (!together.length) {
    throw new HttpError(400, 'L’un de vous a déjà un match à chacun de vos horaires en commun.');
  }
  return together;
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
      throw new HttpError(400, 'Complète ton profil (région, niveau, jours et horaires) avant d’inviter quelqu’un.');
    }
    if (!partner.level || !partner.region) {
      throw new HttpError(400, `${partner.name} n’a pas encore renseigné son niveau et sa région.`);
    }
    if (user.level !== partner.level || user.region !== partner.region) {
      throw new HttpError(400, 'Toi et ton binôme devez avoir le même niveau et la même région');
    }
    // Si l'autre a déjà choisi ses horaires, il en faut au moins un en commun.
    if (upcomingSlotsOf(partner).length && !commonSlots(user, partner).length) {
      throw new HttpError(400, 'Aucun horaire en commun avec ton binôme');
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
    if (!profileComplete(me)) {
      throw new HttpError(400, 'Complète ton profil (région, niveau, jours et horaires) avant d’accepter.');
    }
    if (!profileComplete(inviter)) {
      throw new HttpError(400, `${inviter.name} n’a plus d’horaires disponibles : demande-lui de les remettre.`);
    }
    if (me.level !== inviter.level || me.region !== inviter.region) {
      throw new HttpError(400, 'Vous n’avez plus le même niveau ou la même région.');
    }
    if (!commonSlots(inviter, me).length) {
      throw new HttpError(400, 'Vous n’avez plus aucun horaire en commun. Mets à jour tes disponibilités, puis réessaie.');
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
