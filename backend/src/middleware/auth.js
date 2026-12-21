const prisma = require('../db');
const { readToken, isTokenCurrent } = require('../security');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  const token = header.slice('Bearer '.length);
  let payload;
  try {
    payload = readToken(token);
    req.userId = payload.userId;
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  // Joueur banni : seul « mon profil » reste accessible, pour que l'app puisse afficher l'écran de bannissement.
  const account = await prisma.user.findUnique({ where: { id: req.userId }, select: { isBanned: true, isAdmin: true, emailVerified: true, tokenVersion: true } });
  // Compte supprimé, ou mot de passe changé depuis cette connexion.
  if (!isTokenCurrent(payload, account)) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  const readsOwnProfile = req.method === 'GET' && req.baseUrl === '/profile' && req.path === '/me';
  if (account.isBanned && !readsOwnProfile) {
    return res.status(403).json({ error: 'Compte banni', banned: true });
  }
  // Email pas encore confirmé : seuls son profil et la confirmation sont accessibles.
  if (!account.emailVerified && !account.isAdmin && !readsOwnProfile && req.baseUrl !== '/auth') {
    return res.status(403).json({ error: 'Confirme ton email pour continuer.', unverified: true });
  }
  next();
}

async function requireAdmin(req, res, next) {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user || !user.isAdmin) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

async function isAdminUser(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  return Boolean(user && user.isAdmin);
}

module.exports = { requireAuth, requireAdmin, isAdminUser };
