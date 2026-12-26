const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { GROUP_INCLUDE, addMemberToGroup } = require('../group-helpers');
const { loadHistory } = require('../history');
const { hasStarted } = require('../slots');
const { cancelLateGroups } = require('../cancel-late');
const { toPublicUser, registrationError } = require('../security');

const router = express.Router();

router.get('/groups', requireAuth, requireAdmin, async (req, res) => {
  const groups = await prisma.matchGroup.findMany({
    include: GROUP_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  res.json({ groups: groups.map((g) => ({ ...g, unreadCount: 0 })) });
});

/** Tous les groupes créés depuis le début, y compris ceux des cycles effacés. */
router.get('/history', requireAuth, requireAdmin, async (req, res) => {
  res.json({ matches: await loadHistory() });
});

router.get('/players', requireAuth, requireAdmin, async (req, res) => {
  const players = await prisma.user.findMany({ where: { isAdmin: false, isBanned: false }, orderBy: { createdAt: 'desc' } });
  res.json({ players: players.map(toPublicUser) });
});

router.get('/banned-players', requireAuth, requireAdmin, async (req, res) => {
  const players = await prisma.user.findMany({ where: { isAdmin: false, isBanned: true }, orderBy: { createdAt: 'desc' } });
  res.json({ players: players.map(toPublicUser), count: players.length });
});

router.get('/reports', requireAuth, requireAdmin, async (req, res) => {
  const reports = await prisma.playerReport.findMany({
    include: {
      reportedUser: { select: { id: true, name: true, email: true, isBanned: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ reports });
});

router.post('/players/:playerId/ban', requireAuth, requireAdmin, async (req, res) => {
  const { playerId } = req.params;
  const user = await prisma.user.findUnique({ where: { id: playerId } });
  if (!user || user.isAdmin) return res.status(404).json({ error: 'Joueur introuvable' });

  // Motif affiché au joueur banni : celui choisi par l'admin, sinon celui du dernier signalement.
  const given = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  let banReason = given || null;
  if (!banReason) {
    const lastReport = await prisma.playerReport.findFirst({ where: { reportedUserId: playerId }, orderBy: { createdAt: 'desc' } });
    banReason = lastReport ? lastReport.reason : null;
  }

  // Trouver les groupes du joueur avant de le retirer
  const memberships = await prisma.matchGroupMember.findMany({ where: { userId: playerId }, select: { groupId: true } });
  const groupIds = memberships.map((m) => m.groupId);

  await prisma.user.update({ where: { id: playerId }, data: { isBanned: true, banReason } });
  // Coupe tout de suite ses chats ouverts.
  req.app.get('io')?.in(`user:${playerId}`).disconnectSockets(true);

  // Supprimer les votes du joueur dans ces groupes
  await prisma.timeVote.deleteMany({ where: { userId: playerId } });
  await prisma.courtBookingVote.deleteMany({ where: { userId: playerId } });

  // Retirer le joueur de tous ses groupes
  await prisma.matchGroupMember.deleteMany({ where: { userId: playerId } });

  if (groupIds.length > 0) {
    // Remettre les groupes qui n'ont plus 4 membres à OPEN
    await prisma.matchGroup.updateMany({
      where: { id: { in: groupIds }, status: 'FULL' },
      data: { status: 'OPEN' },
    });
    // Match fixé mais pas encore joué : il se rouvre pour trouver un remplaçant, sauf si le terrain est déjà réservé.
    const fixed = await prisma.matchGroup.findMany({
      where: { id: { in: groupIds }, status: 'CONFIRMED', time: { not: null }, courtBooked: false },
    });
    await prisma.matchGroup.updateMany({
      where: { id: { in: fixed.filter((g) => !hasStarted(g)).map((g) => g.id) } },
      data: { status: 'OPEN', confirmedTime: null },
    });

    // Supprimer les groupes devenus vides (en cascade)
    const emptyGroups = await prisma.matchGroup.findMany({
      where: { id: { in: groupIds }, members: { none: {} } },
      select: { id: true },
    });
    const emptyIds = emptyGroups.map((g) => g.id);
    if (emptyIds.length > 0) {
      await prisma.message.deleteMany({ where: { groupId: { in: emptyIds } } });
      await prisma.timeVote.deleteMany({ where: { groupId: { in: emptyIds } } });
      await prisma.courtBookingVote.deleteMany({ where: { groupId: { in: emptyIds } } });
      await prisma.matchGroup.deleteMany({ where: { id: { in: emptyIds } } });
    }
  }

  // À moins d'une heure du match, il n'est plus temps de trouver un remplaçant.
  cancelLateGroups().catch((err) => console.error('[annulation]', err));
  res.json({ ok: true });
});

router.post('/groups/:groupId/add-player', requireAuth, requireAdmin, async (req, res) => {
  const { groupId } = req.params;
  const { mode, name, email, password } = req.body;

  const group = await prisma.matchGroup.findUnique({ where: { id: groupId } });
  if (!group) {
    return res.status(404).json({ error: 'Group not found' });
  }

  let player;

  if (mode === 'register') {
    const invalid = registrationError(req.body);
    if (invalid) return res.status(400).json({ error: invalid });
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    player = await prisma.user.create({ data: { name, email, passwordHash, emailVerified: true, availableDates: [] } });
  } else if (mode === 'login') {
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    player = await prisma.user.findUnique({ where: { email } });
    if (!player || !(await bcrypt.compare(password, player.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
  } else {
    return res.status(400).json({ error: 'mode must be "register" or "login"' });
  }

  try {
    await addMemberToGroup(groupId, player.id);
  } catch (e) {
    return res.status(400).json({ error: group.status === 'CANCELLED' ? 'Cette partie est annulée' : 'Ce groupe est déjà complet (4 joueurs maximum)' });
  }

  const updatedGroup = await prisma.matchGroup.findUnique({ where: { id: groupId }, include: GROUP_INCLUDE });
  res.status(201).json({ player: toPublicUser(player), group: { ...updatedGroup, unreadCount: 0 } });
});

module.exports = router;
