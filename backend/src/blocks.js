const prisma = require('./db');

/** Joueurs que `userId` a bloqués ou qui l'ont bloqué : le blocage vaut dans les deux sens. */
async function blockedIds(userId) {
  const blocks = await prisma.playerBlock.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));
}

async function isBlocked(userId, otherId) {
  return (await blockedIds(userId)).includes(otherId);
}

module.exports = { blockedIds, isBlocked };
