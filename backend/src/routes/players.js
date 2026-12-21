const express = require('express');
const prisma = require('../db');
const { requireAuth, isAdminUser } = require('../middleware/auth');
const { limiter } = require('../security');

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
      id: { not: req.userId },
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
