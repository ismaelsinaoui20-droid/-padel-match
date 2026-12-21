const prisma = require('../db');
const { canChat } = require('../routes/direct-messages');
const { isAdminUser } = require('../middleware/auth');
const { readToken, isTokenCurrent } = require('../security');
const notifications = require('../notifications');

const MAX_MESSAGE = 2000;
const MAX_EVENTS = 40; // par tranche de 10 secondes et par connexion

const TIME_PATTERN = /^([0-1]\d|2[0-3]):([0-5]\d)$/;

function dmRoom(userIdA, userIdB) {
  return `dm:${[userIdA, userIdB].sort().join(':')}`;
}

async function loadTimeVotes(groupId) {
  return prisma.timeVote.findMany({
    where: { groupId },
    include: { user: { select: { id: true, name: true } } },
  });
}

async function loadCourtVotes(groupId) {
  return prisma.courtBookingVote.findMany({
    where: { groupId },
    include: { user: { select: { id: true, name: true } } },
  });
}

function registerChatSockets(io) {
  io.use(async (socket, next) => {
    let payload;
    try {
      payload = readToken(socket.handshake.auth.token);
      socket.userId = payload.userId;
      socket.data.userId = payload.userId;
    } catch {
      return next(new Error('Invalid or expired token'));
    }
    try {
      const account = await prisma.user.findUnique({ where: { id: socket.userId }, select: { isBanned: true, isAdmin: true, emailVerified: true, tokenVersion: true } });
      if (!isTokenCurrent(payload, account)) return next(new Error('Invalid or expired token'));
      if (account.isBanned) return next(new Error('Compte banni'));
      if (!account.emailVerified && !account.isAdmin) return next(new Error('Email non confirmé'));
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on('connection', (socket) => {
    // Permet de couper toutes les connexions d'un joueur (bannissement, mot de passe changé).
    socket.join(`user:${socket.userId}`);

    // Un événement mal formé est ignoré : sans ce filtre, il ferait planter tout le serveur.
    let windowStart = Date.now();
    let events = 0;
    socket.use(([event, payload], next) => {
      if (Date.now() - windowStart > 10000) {
        windowStart = Date.now();
        events = 0;
      }
      events += 1;
      if (events > MAX_EVENTS) return;
      const valid = event === 'join_group' ? typeof payload === 'string' : payload !== null && typeof payload === 'object';
      if (valid) next();
    });

    socket.on('join_group', async (groupId) => {
      try {
        const membership = await prisma.matchGroupMember.findUnique({
          where: { groupId_userId: { groupId, userId: socket.userId } },
        });
        if (!membership && !(await isAdminUser(socket.userId))) return;
        socket.join(groupId);
      } catch (err) {
        console.error('[socket] join_group error:', err);
      }
    });

    socket.on('send_message', async ({ groupId, content }) => {
      try {
        if (!content || !content.trim()) return;

        const membership = await prisma.matchGroupMember.findUnique({
          where: { groupId_userId: { groupId, userId: socket.userId } },
        });
        const isAdmin = await isAdminUser(socket.userId);
        if (!membership && !isAdmin) return;

        const group = await prisma.matchGroup.findUnique({ where: { id: groupId } });
        if (!group || (!isAdmin && group.status === 'CONFIRMED' && group.courtBooked)) return;

        const message = await prisma.message.create({
          data: { groupId, userId: socket.userId, content: content.trim().slice(0, MAX_MESSAGE) },
          include: { user: { select: { id: true, name: true, isAdmin: true } } },
        });

        io.to(groupId).emit('new_message', message);
        notifications.notifyGroupMessage(io, {
          groupId,
          senderId: socket.userId,
          senderName: message.user.name,
          content: message.content,
        });
      } catch (err) {
        console.error('[socket] send_message error:', err);
      }
    });

    socket.on('propose_time', async ({ groupId, time }) => {
      try {
        if (!TIME_PATTERN.test(time)) return;

        const membership = await prisma.matchGroupMember.findUnique({
          where: { groupId_userId: { groupId, userId: socket.userId } },
        });
        if (!membership) return;

        const group = await prisma.matchGroup.findUnique({
          where: { id: groupId },
          include: { members: true },
        });
        if (!group || group.status !== 'FULL') return;

        await prisma.timeVote.upsert({
          where: { groupId_userId: { groupId, userId: socket.userId } },
          update: { time },
          create: { groupId, userId: socket.userId, time },
        });

        const votes = await loadTimeVotes(groupId);
        io.to(groupId).emit('time_votes_updated', { groupId, votes });

        const allAgree =
          votes.length === group.members.length && votes.every((v) => v.time === time);

        if (allAgree) {
          await prisma.matchGroup.update({
            where: { id: groupId },
            data: { status: 'CONFIRMED', confirmedTime: time },
          });
          io.to(groupId).emit('match_confirmed', { groupId, time });
          notifications.notifyMatchConfirmed({ groupId, time });
        } else {
          const proposer = votes.find((v) => v.userId === socket.userId);
          notifications.notifyTimeProposed(io, {
            groupId,
            proposerId: socket.userId,
            proposerName: proposer ? proposer.user.name : 'Un joueur',
            time,
          });
        }
      } catch (err) {
        console.error('[socket] propose_time error:', err);
      }
    });

    socket.on('confirm_court_booked', async ({ groupId }) => {
      try {
        const membership = await prisma.matchGroupMember.findUnique({
          where: { groupId_userId: { groupId, userId: socket.userId } },
        });
        if (!membership) return;

        const group = await prisma.matchGroup.findUnique({
          where: { id: groupId },
          include: { members: true },
        });
        if (!group || group.status !== 'CONFIRMED' || group.courtBooked) return;

        await prisma.courtBookingVote.upsert({
          where: { groupId_userId: { groupId, userId: socket.userId } },
          update: {},
          create: { groupId, userId: socket.userId },
        });

        const votes = await loadCourtVotes(groupId);
        io.to(groupId).emit('court_votes_updated', { groupId, votes });

        if (votes.length === group.members.length) {
          await prisma.matchGroup.update({ where: { id: groupId }, data: { courtBooked: true } });
          io.to(groupId).emit('court_booked_confirmed', { groupId });
        }
      } catch (err) {
        console.error('[socket] confirm_court_booked error:', err);
      }
    });

    socket.on('join_dm', async ({ withUserId }) => {
      try {
        if (!(await canChat(socket.userId, withUserId))) return;
        socket.join(dmRoom(socket.userId, withUserId));
      } catch (err) {
        console.error('[socket] join_dm error:', err);
      }
    });

    socket.on('send_dm', async ({ withUserId, content }) => {
      try {
        if (!content || !content.trim()) return;
        if (!(await canChat(socket.userId, withUserId))) return;

        const message = await prisma.directMessage.create({
          data: { senderId: socket.userId, recipientId: withUserId, content: content.trim().slice(0, MAX_MESSAGE) },
          include: { sender: { select: { id: true, name: true } } },
        });

        io.to(dmRoom(socket.userId, withUserId)).emit('new_dm', message);
        notifications.notifyDirectMessage(io, {
          room: dmRoom(socket.userId, withUserId),
          senderId: socket.userId,
          senderName: message.sender.name,
          recipientId: withUserId,
          content: message.content,
        });
      } catch (err) {
        console.error('[socket] send_dm error:', err);
      }
    });
  });
}

module.exports = { registerChatSockets };
