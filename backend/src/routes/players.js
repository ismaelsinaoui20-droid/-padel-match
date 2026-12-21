const express = require('express');
const prisma = require('../db');
const { requireAuth, isAdminUser } = require('../middleware/auth');
const { limiter } = require('../security');
const { blockedIds, isBlocked } = require('../blocks');

const router = express.Router();

const reportLimiter = limiter({ minutes: 60, limit: 10, key: (req) => req.userId });

router.get('/search', requireAuth, async (req, res) => {
  const q = String(req.query.q ?? '').trim().slice(0, 60);
  if (!q) {
    return res.json({ players: [] });
  }

  const players = await prisma.user.findMany({
    where: {
      isAdmin: false,
      isBanned: false,
      emailVerified: true,
      id: { notIn: [req.userId, ...(await blockedIds(req.userId))] },
      name: { contains: q, mode: 'insensitive' },
    },
    select: { id: true, name: true, level: true, region: true },
    take: 10,
  });
  res.json({ players });
});

router.get('/saved', requireAuth, async (req, res) => {
  const saved = await prisma.savedPlayer.findMany({
    where: { userId: req.userId },
    include: { savedUser: { select: { id: true, name: true, level: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ players: saved.map((s) => s.savedUser) });
});

router.post('/:id/save', requireAuth, async (req, res) => {
  const savedUserId = req.params.id;
  if (savedUserId === req.userId) {
    return res.status(400).json({ error: 'Cannot save yourself' });
  }

  const target = await prisma.user.findUnique({ where: { id: savedUserId } });
  if (!target) {
    return res.status(404).json({ error: 'Player not found' });
  }
  if (await isBlocked(req.userId, savedUserId)) {
    return res.status(403).json({ error: 'Tu ne peux pas enregistrer ce joueur.' });
  }

  await prisma.savedPlayer.upsert({
    where: { userId_savedUserId: { userId: req.userId, savedUserId } },
    update: {},
    create: { userId: req.userId, savedUserId },
  });

  res.status(201).json({ ok: true });
});

router.delete('/:id/save', requireAuth, async (req, res) => {
  await prisma.savedPlayer.deleteMany({
    where: { userId: req.userId, savedUserId: req.params.id },
  });
  res.json({ ok: true });
});

router.get('/blocked', requireAuth, async (req, res) => {
  const blocks = await prisma.playerBlock.findMany({
    where: { blockerId: req.userId },
    include: { blocked: { select: { id: true, name: true, level: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ players: blocks.map((b) => b.blocked) });
});

router.post('/:id/block', requireAuth, async (req, res) => {
  const me = req.userId;
  const other = req.params.id;
  if (other === me) return res.status(400).json({ error: 'Tu ne peux pas te bloquer toi-même.' });

  const target = await prisma.user.findUnique({ where: { id: other }, select: { isAdmin: true } });
  if (!target) return res.status(404).json({ error: 'Joueur introuvable' });
  if (target.isAdmin) return res.status(400).json({ error: "Tu ne peux pas bloquer l'administrateur." });

  await prisma.$transaction([
    prisma.playerBlock.upsert({
      where: { blockerId_blockedId: { blockerId: me, blockedId: other } },
      update: {},
      create: { blockerId: me, blockedId: other },
    }),
    prisma.savedPlayer.deleteMany({
      where: { OR: [{ userId: me, savedUserId: other }, { userId: other, savedUserId: me }] },
    }),
    prisma.duoInvite.updateMany({
      where: { status: 'PENDING', OR: [{ fromId: me, toId: other }, { fromId: other, toId: me }] },
      data: { status: 'CANCELLED', respondedAt: new Date() },
    }),
  ]);
  res.status(201).json({ ok: true });
});

router.delete('/:id/block', requireAuth, async (req, res) => {
  await prisma.playerBlock.deleteMany({ where: { blockerId: req.userId, blockedId: req.params.id } });
  res.json({ ok: true });
});

router.post('/:id/report', requireAuth, reportLimiter, async (req, res) => {
  const reportedUserId = req.params.id;
  const { reason } = req.body;

  if (reportedUserId === req.userId) {
    return res.status(400).json({ error: 'Cannot report yourself' });
  }
  if (await isAdminUser(reportedUserId)) {
    return res.status(400).json({ error: 'Cannot report the administrator' });
  }
  if (typeof reason !== 'string' || !reason.trim()) {
    return res.status(400).json({ error: 'reason is required' });
  }

  await prisma.playerReport.create({
    data: { userId: req.userId, reportedUserId, reason: reason.trim().slice(0, 500) },
  });

  res.status(201).json({ ok: true });
});

module.exports = router;
