const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const MIN_PASSWORD = 8;

/** `v` change quand le mot de passe est réinitialisé : les anciennes connexions ne marchent alors plus. */
function signToken(user) {
  return jwt.sign({ userId: user.id, v: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

function readToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
}

/** Les jetons créés avant l'ajout de `v` comptent comme la version 0. */
function isTokenCurrent(payload, account) {
  return Boolean(account) && (payload.v ?? 0) === account.tokenVersion;
}

/** Profil envoyé à l'app : jamais le mot de passe, ni le code de réinitialisation. */
function toPublicUser(user) {
  const { passwordHash, resetCode, resetCodeExpiresAt, resetCodeAttempts, tokenVersion, ...publicUser } = user;
  return publicUser;
}

const EMAIL_PATTERN = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

function passwordError(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    return `Le mot de passe doit faire au moins ${MIN_PASSWORD} caractères.`;
  }
  // bcrypt ignore tout ce qui dépasse 72 octets.
  if (Buffer.byteLength(password) > 72) return 'Le mot de passe est trop long.';
  return null;
}

/** Message d'erreur si l'inscription n'est pas valable, sinon null. */
function registrationError({ name, email, password }) {
  if (typeof name !== 'string' || !name.trim() || name.length > 60) return 'Indique ton nom (60 caractères maximum).';
  if (typeof email !== 'string' || email.length > 200 || !EMAIL_PATTERN.test(email)) return 'Cet email n\'est pas valable.';
  return passwordError(password);
}

/** Adresse du visiteur. Render passe par Cloudflare, qui fournit la vraie adresse dans cet en-tête. */
function clientIp(req) {
  return ipKeyGenerator(req.headers['cf-connecting-ip'] || req.ip);
}

const bodyEmail = (req) => String(req.body?.email ?? '').trim().toLowerCase().slice(0, 200);

function limiter({ minutes, limit, key, failuresOnly = false }) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    keyGenerator: key,
    skipSuccessfulRequests: failuresOnly,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Trop de tentatives, réessaie un peu plus tard.' },
  });
}

module.exports = {
  signToken,
  readToken,
  isTokenCurrent,
  toPublicUser,
  passwordError,
  registrationError,
  clientIp,
  bodyEmail,
  limiter,
};
