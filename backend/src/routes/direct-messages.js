const express = require('express');
const prisma = require('../db');
const { requireAuth, isAdminUser } = require('../middleware/auth');
const { blockedIds, isBlocked } = require('../blocks');

const router = express.Router();

// Chat privé autorisé avec l'admin, un joueur enregistré, un membre d'un de ses groupes,
// ou quelqu'un avec qui on a déjà échangé (les groupes sont effacés à chaque cycle).
async function canChat(userId, otherId) {
  if (userId === otherId) return false;
  if (await isAdminUser(userId)) return true;
  if (await isAdminUser(otherId)) return true;

  const me = await prisma.user.findUnique({ where: { id: userId } });
  if (!me || me.isBanned) return false;
  if (await isBlocked(userId, otherId)) return false;

  const saved = await prisma.savedPlayer.findFirst({
    where: {
      OR: [
        { userId, savedUserId: otherId },
        { userId: otherId, savedUserId: userId },
      ],
    },
  });
  if (saved) return true;

  const sharedGroup = await prisma.matchGroup.findFirst({
    where: {
      AND: [{ members: { some: { userId } } }, { members: { some: { userId: otherId } } }],
    },
  });
  if (sharedGroup) return true;

  const history = await prisma.directMessage.findFirst({
    where: {
      OR: [
        { senderId: userId, recipientId: otherId },
        { senderId: otherId, recipientId: userId },
      ],
    },
  });
  return Boolean(history);
}

router.get('/unread-count', requireAuth, async (req, res) => {
  const blocked = await blockedIds(req.userId);
  // Les invitations en binôme en attente comptent comme des messages non lus (badge de l'onglet Messages).
  const [messages, invites] = await Promise.all([
    prisma.directMessage.count({ where: { recipientId: req.userId, read: false, senderId: { notIn: blocked } } }),
    prisma.duoInvite.count({ where: { toId: req.userId, status: 'PENDING' } }),
  ]);
  res.json({ count: messages + invites });
});

router.get('/conversations', requireAuth, async (req, res) => {
  const blocked = await blockedIds(req.userId);
  const messages = await prisma.directMessage.findMany({
    where: {
      OR: [
        { senderId: req.userId, recipientId: { notIn: blocked } },
        { recipientId: req.userId, senderId: { notIn: blocked } },
      ],
    },
    orderBy: { createdAt: 'desc' },
    include: {
      sender: { select: { id: true, name: true } },
      recipient: { select: { id: true, name: true } },
    },
  });

  const conversations = new Map();
  for (const m of messages) {
    const isMine = m.senderId === req.userId;
    const other = isMine ? m.recipient : m.sender;
    if (!conversations.has(other.id)) {
      conversations.set(other.id, {
        userId: other.id,
        name: other.name,
        lastMessage: m.content,
        lastMessageAt: m.createdAt,
        fromMe: isMine,
        unreadCount: 0,
      });
    }
    if (!isMine && !m.read) {
      conversations.get(other.id).unreadCount += 1;
    }
  }

  res.json({ conversations: [...conversations.values()] });
});

router.get('/:userId', requireAuth, async (req, res) => {
  const otherId = req.params.userId;
  if (!(await canChat(req.userId, otherId))) {
    return res.status(403).json({ error: 'You cannot chat with this player' });
  }

  const messages = await prisma.directMessage.findMany({
    where: {
      OR: [
        { senderId: req.userId, recipientId: otherId },
        { senderId: otherId, recipientId: req.userId },
      ],
    },
    orderBy: { createdAt: 'asc' },
  });

  await prisma.directMessage.updateMany({
    where: { senderId: otherId, recipientId: req.userId, read: false },
    data: { read: true },
  });

  res.json({ messages });
});

module.exports = { router, canChat };
