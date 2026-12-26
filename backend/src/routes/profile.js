const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { getUpcomingSlots } = require('../slots');
const { toPublicUser } = require('../security');

const router = express.Router();

const LEVELS = ['P25', 'P50', 'P100', 'P250', 'P500', 'P1000'];

router.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  // Compte supprimé : l'app doit déconnecter cet appareil.
  if (!user) return res.status(401).json({ error: 'Account not found' });
  res.json(toPublicUser(user));
});

router.put('/me', requireAuth, async (req, res) => {
  const { age, region, level, availableDates, availableSlots, emailNotifications } = req.body;

  if (level !== undefined && !LEVELS.includes(level)) {
    return res.status(400).json({ error: `level must be one of ${LEVELS.join(', ')}` });
  }
  // Page ouverte avant l'arrivée des horaires : elle n'envoie que des jours.
  if (availableDates !== undefined && availableSlots === undefined) {
    return res.status(400).json({ error: 'Recharge la page : il faut maintenant choisir tes horaires.' });
  }
  if (availableSlots !== undefined) {
    const validSlots = getUpcomingSlots();
    if (!Array.isArray(availableSlots) || availableSlots.some((s) => !validSlots.includes(s))) {
      return res.status(400).json({ error: 'Un des horaires choisis n’est plus possible. Recharge la page.' });
    }
  }
  if (age !== undefined && (typeof age !== 'number' || age < 0 || age > 120)) {
    return res.status(400).json({ error: 'age must be a realistic number' });
  }
  if (region !== undefined && (typeof region !== 'string' || !region.trim() || region.length > 60)) {
    return res.status(400).json({ error: 'region must be a non-empty string' });
  }

  if (emailNotifications !== undefined && typeof emailNotifications !== 'boolean') {
    return res.status(400).json({ error: 'emailNotifications must be true or false' });
  }

  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { age, region: region?.trim(), level, availableSlots: availableSlots && [...new Set(availableSlots)], emailNotifications },
  });

  res.json(toPublicUser(user));
});

module.exports = router;
