const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sendPasswordResetEmail, sendVerificationEmail } = require('../mailer');
const {
  signToken,
  toPublicUser,
  passwordError,
  registrationError,
  clientIp,
  bodyEmail,
  limiter,
} = require('../security');

const router = express.Router();

const RESET_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 6;

// Limites par adresse assez larges : plusieurs joueurs peuvent partager le même Wi-Fi ou réseau mobile.
const registerLimiter = limiter({ minutes: 60, limit: 40, key: clientIp });
const loginLimiters = [
  limiter({ minutes: 15, limit: 60, key: clientIp, failuresOnly: true }),
  limiter({ minutes: 15, limit: 8, key: (req) => `${clientIp(req)}|${bodyEmail(req)}`, failuresOnly: true }),
  limiter({ minutes: 15, limit: 60, key: bodyEmail, failuresOnly: true }),
];
const forgotPasswordLimiters = [
  limiter({ minutes: 15, limit: 15, key: clientIp }),
  limiter({ minutes: 60, limit: 5, key: bodyEmail }),
];
const codeLimiter = limiter({ minutes: 15, limit: 40, key: clientIp, failuresOnly: true });

const resendLimiter = limiter({ minutes: 60, limit: 5, key: (req) => req.userId });

const allStrings = (...values) => values.every((v) => typeof v === 'string' && v);

/**
 * Renvoie le joueur si le code est bon, sinon null. Chaque essai est compté dans la base avant
 * de comparer : après MAX_CODE_ATTEMPTS essais le code ne vaut plus rien, même si les essais arrivent tous en même temps.
 */
async function checkResetCode(email, code) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user?.resetCode || !user.resetCodeExpiresAt || user.resetCodeExpiresAt < new Date()) return null;

  const counted = await prisma.user.updateMany({
    where: { id: user.id, resetCode: user.resetCode, resetCodeAttempts: { lt: MAX_CODE_ATTEMPTS } },
    data: { resetCodeAttempts: { increment: 1 } },
  });
  return counted.count === 1 && user.resetCode === code ? user : null;
}

/** Nouveau code à 6 chiffres pour ce joueur, envoyé avec `send` (l'ancien ne marche plus). */
async function sendNewCode(user, send) {
  const resetCode = String(crypto.randomInt(100000, 1000000));
  const resetCodeExpiresAt = new Date(Date.now() + RESET_MINUTES * 60 * 1000);
  await prisma.user.update({
    where: { id: user.id },
    data: { resetCode, resetCodeExpiresAt, resetCodeAttempts: 0 },
  });

  if (process.env.NODE_ENV !== 'production' && !process.env.GMAIL_REFRESH_TOKEN) {
    // Sur le PC, sans email configuré : le code s'affiche dans la console, jamais dans la réponse.
    console.log(`[code] Pour ${user.email} : ${resetCode}`);
    return;
  }
  await send(user.email, resetCode);
}

/**
 * Envoie le code de confirmation. Renvoie le joueur à jour, ou null si l'adresse n'est pas valable.
 * Si c'est notre service d'email qui est en panne, on laisse entrer le joueur : sinon plus personne ne pourrait s'inscrire.
 */
async function startEmailVerification(user) {
  try {
    await sendNewCode(user, sendVerificationEmail);
    return user;
  } catch (err) {
    if (err.status === 400) return null;
    console.error('[verification] Email en panne, joueur accepté sans confirmation :', err);
    return prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  }
}

router.post('/register', registerLimiter, async (req, res) => {
  const { name, email, password } = req.body;
  const invalid = registrationError(req.body);
  if (invalid) return res.status(400).json({ error: invalid });

  const existing = await prisma.user.findUnique({ where: { email } });
  // Une inscription jamais confirmée ne bloque pas le vrai propriétaire de l'adresse : il peut la reprendre.
  if (existing && (existing.emailVerified || existing.isAdmin || existing.isBanned)) {
    return res.status(409).json({ error: 'Un compte existe déjà avec cet email.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const created = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { name, passwordHash, tokenVersion: { increment: 1 } },
      })
    : await prisma.user.create({ data: { name, email, passwordHash, availableDates: [] } });

  const user = await startEmailVerification(created);
  if (!user) {
    await prisma.user.delete({ where: { id: created.id } });
    return res.status(400).json({ error: "Cet email n'est pas valable." });
  }

  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
});

/** Le joueur entre le code reçu à l'inscription. */
router.post('/verify-email', requireAuth, codeLimiter, async (req, res) => {
  const account = await prisma.user.findUnique({ where: { id: req.userId } });
  if (account.emailVerified) return res.json({ user: toPublicUser(account) });

  const code = req.body?.code;
  if (!allStrings(code) || !(await checkResetCode(account.email, code))) {
    return res.status(400).json({ error: 'Code invalide ou expiré' });
  }
  const user = await prisma.user.update({
    where: { id: account.id },
    data: { emailVerified: true, resetCode: null, resetCodeExpiresAt: null, resetCodeAttempts: 0 },
  });
  res.json({ user: toPublicUser(user) });
});

router.post('/resend-verification', requireAuth, resendLimiter, async (req, res) => {
  const account = await prisma.user.findUnique({ where: { id: req.userId } });
  const user = account.emailVerified ? account : await startEmailVerification(account);
  if (!user) return res.status(400).json({ error: "Cet email n'est pas valable." });
  res.json({ user: toPublicUser(user) });
});

router.post('/login', loginLimiters, async (req, res) => {
  const { email, password } = req.body;
  if (!allStrings(email, password)) {
    return res.status(400).json({ error: 'Email et mot de passe sont requis.' });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
  }

  res.json({ token: signToken(user), user: toPublicUser(user) });
});

router.post('/forgot-password', forgotPasswordLimiters, async (req, res) => {
  const { email } = req.body;
  if (!allStrings(email)) {
    return res.status(400).json({ error: 'Indique ton email.' });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.json({ expiresInMinutes: RESET_MINUTES });
  }

  try {
    await sendNewCode(user, sendPasswordResetEmail);
  } catch (err) {
    console.error('[forgot-password] Échec envoi email:', err);
    return res.status(500).json({ error: "Impossible d'envoyer l'email. Réessaie plus tard." });
  }

  res.json({ expiresInMinutes: RESET_MINUTES });
});

router.post('/verify-reset-code', codeLimiter, async (req, res) => {
  const { email, code } = req.body;
  if (!allStrings(email, code) || !(await checkResetCode(email, code))) {
    return res.status(400).json({ error: 'Code invalide ou expiré' });
  }
  res.json({ valid: true });
});

router.post('/reset-password', codeLimiter, async (req, res) => {
  const { email, code, newPassword } = req.body;
  const invalid = passwordError(newPassword);
  if (invalid) return res.status(400).json({ error: invalid });

  const found = allStrings(email, code) ? await checkResetCode(email, code) : null;
  if (!found) return res.status(400).json({ error: 'Code invalide ou expiré' });

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const user = await prisma.user.update({
    where: { id: found.id },
    data: {
      passwordHash,
      emailVerified: true, // le code est arrivé dans sa boîte : l'adresse est bien la sienne
      resetCode: null,
      resetCodeExpiresAt: null,
      resetCodeAttempts: 0,
      tokenVersion: { increment: 1 },
    },
  });
  req.app.get('io')?.in(`user:${user.id}`).disconnectSockets(true);

  res.json({ token: signToken(user), user: toPublicUser(user) });
});

module.exports = router;
