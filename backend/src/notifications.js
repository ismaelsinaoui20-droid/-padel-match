/**
 * Emails de notification : nouveau message, groupe complet, partie annulée, horaire proposé, horaire validé.
 *
 * Règles pour ne pas noyer les joueurs :
 *  - pas d'email à quelqu'un qui a déjà le chat ouvert (il voit le message en direct) ;
 *  - au plus un email par conversation tous les quarts d'heure (messages), dix minutes (horaires) ;
 *  - rien pour un joueur qui a désactivé les emails dans « Mon compte », ni pour un compte banni.
 * Un échec d'envoi n'est jamais remonté : il est seulement noté dans les logs.
 */
const prisma = require('./db');
const { sendEmail } = require('./mailer');
const { formatDateLabel, formatMatchDate } = require('./group-helpers');

const APP_URL = (process.env.APP_URL || 'https://padel-match-nine.vercel.app').replace(/\/$/, '');

const MESSAGE_COOLDOWN_MS = 15 * 60 * 1000;
const TIME_COOLDOWN_MS = 10 * 60 * 1000;
const ONCE_COOLDOWN_MS = 60 * 60 * 1000;

const USER_SELECT = { id: true, name: true, email: true, emailNotifications: true, isBanned: true };

// ── Anti-répétition (en mémoire : repart de zéro au redémarrage du serveur, ce qui reste sans gravité)
const lastSent = new Map();
function allow(key, windowMs) {
  const now = Date.now();
  const previous = lastSent.get(key);
  if (previous && now - previous < windowMs) return false;
  lastSent.set(key, now);
  return true;
}
setInterval(() => {
  const limit = Date.now() - 2 * ONCE_COOLDOWN_MS;
  for (const [key, at] of lastSent) if (at < limit) lastSent.delete(key);
}, 30 * 60 * 1000).unref();

// ── Outils
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function excerpt(content, max = 160) {
  const flat = String(content).replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function canEmail(user) {
  return Boolean(user && user.email && user.emailNotifications !== false && !user.isBanned);
}

/** Identifiants des joueurs actuellement connectés à une « salle » de chat (ils voient déjà les messages). */
async function connectedUserIds(io, room) {
  try {
    const sockets = await io.in(room).fetchSockets();
    return new Set(sockets.map((s) => (s.data && s.data.userId) || s.userId).filter(Boolean));
  } catch {
    return new Set();
  }
}

function renderEmail({ title, lines, ctaLabel, ctaUrl }) {
  const body = lines
    .map((line) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.5;color:#1b2540;">${line}</p>`)
    .join('');
  return `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;">
      <h2 style="color:#FF8A3D;margin:0 0 16px;">Padel Match</h2>
      <h3 style="margin:0 0 16px;color:#11213F;font-size:20px;">${title}</h3>
      ${body}
      <p style="margin:24px 0;">
        <a href="${ctaUrl}" style="background:#FF8A3D;color:#1F0B00;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block;">${ctaLabel}</a>
      </p>
      <p style="font-size:12px;color:#7a869f;margin-top:28px;">
        Tu reçois cet email car tu as un compte Padel Match. Tu peux le désactiver dans Mon compte → Notifications.
      </p>
    </div>`;
}

async function deliver(to, subject, html) {
  try {
    await sendEmail({ to, subject, html });
  } catch (err) {
    console.error('[notifications] envoi impossible:', err.message);
  }
}

/** Exécute une notification sans jamais faire planter l'appelant. */
async function safely(label, fn) {
  try {
    await fn();
  } catch (err) {
    console.error(`[notifications] ${label}:`, err);
  }
}

// ── Notifications

/** Le groupe vient d'atteindre 4 joueurs. */
function notifyGroupFull(groupId) {
  return safely('groupe complet', async () => {
    const group = await prisma.matchGroup.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: { select: USER_SELECT } } } },
    });
    if (!group) return;

    const date = formatMatchDate(group.date, group.time);
    const names = group.members.map((m) => escapeHtml(m.user.name)).join(', ');
    const html = renderEmail({
      title: 'Ton groupe est complet 🎾',
      lines: [
        `Ton groupe est complet : <b>${date}</b> (niveau ${escapeHtml(group.level)} · ${escapeHtml(group.region)}).`,
        `Joueurs : ${names}.`,
        group.time
          ? "L'horaire est déjà fixé : il ne reste qu'à réserver le terrain, puis à le confirmer dans le chat."
          : "Il ne reste qu'à proposer un horaire dans le chat.",
      ],
      ctaLabel: 'Ouvrir le chat',
      ctaUrl: `${APP_URL}/chat/${groupId}`,
    });

    await Promise.all(
      group.members
        .filter((m) => canEmail(m.user) && allow(`full:${groupId}:${m.user.id}`, ONCE_COOLDOWN_MS))
        .map((m) => deliver(m.user.email, `Ton groupe est complet : ${date}`, html))
    );
  });
}

/** Il manquait des joueurs une heure avant : la partie est annulée. */
function notifyMatchCancelled(groupId) {
  return safely('partie annulée', async () => {
    const group = await prisma.matchGroup.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: { select: USER_SELECT } } } },
    });
    if (!group) return;

    const date = formatMatchDate(group.date, group.time);
    const missing = 4 - group.members.length;
    const html = renderEmail({
      title: 'Partie annulée',
      lines: [
        `Ta partie est annulée : <b>${date}</b> (niveau ${escapeHtml(group.level)} · ${escapeHtml(group.region)}).`,
        `Il manquait encore ${missing} joueur${missing > 1 ? 's' : ''} une heure avant le début.`,
        'Tes autres horaires ne changent pas. Tu peux aussi en choisir de nouveaux.',
      ],
      ctaLabel: "Choisir d'autres horaires",
      ctaUrl: `${APP_URL}/availability`,
    });

    await Promise.all(
      group.members
        .filter((m) => canEmail(m.user) && allow(`cancel:${groupId}:${m.user.id}`, ONCE_COOLDOWN_MS))
        .map((m) => deliver(m.user.email, `Partie annulée : ${date}`, html))
    );
  });
}

/** Un joueur a écrit dans le chat du groupe. */
function notifyGroupMessage(io, { groupId, senderId, senderName, content }) {
  return safely('message de groupe', async () => {
    const [group, members, online] = await Promise.all([
      prisma.matchGroup.findUnique({ where: { id: groupId } }),
      prisma.matchGroupMember.findMany({
        where: { groupId, userId: { not: senderId } },
        include: { user: { select: USER_SELECT } },
      }),
      connectedUserIds(io, groupId),
    ]);
    if (!group) return;

    const date = formatDateLabel(group.date);
    const html = renderEmail({
      title: `Nouveau message dans ton groupe du ${date}`,
      lines: [`<b>${escapeHtml(senderName)}</b> : « ${escapeHtml(excerpt(content))} »`],
      ctaLabel: 'Répondre',
      ctaUrl: `${APP_URL}/chat/${groupId}`,
    });

    await Promise.all(
      members
        .filter((m) => canEmail(m.user) && !online.has(m.user.id) && allow(`msg:${groupId}:${m.user.id}`, MESSAGE_COOLDOWN_MS))
        .map((m) => deliver(m.user.email, `${senderName} a écrit dans ton groupe (${date})`, html))
    );
  });
}

/** Un joueur propose un horaire (ou vote pour un horaire proposé). */
function notifyTimeProposed(io, { groupId, proposerId, proposerName, time }) {
  return safely('horaire proposé', async () => {
    const [group, members, online] = await Promise.all([
      prisma.matchGroup.findUnique({ where: { id: groupId } }),
      prisma.matchGroupMember.findMany({
        where: { groupId, userId: { not: proposerId } },
        include: { user: { select: USER_SELECT } },
      }),
      connectedUserIds(io, groupId),
    ]);
    if (!group) return;

    const date = formatDateLabel(group.date);
    const html = renderEmail({
      title: `${escapeHtml(proposerName)} propose ${time}`,
      lines: [
        `<b>${escapeHtml(proposerName)}</b> propose de jouer à <b>${time}</b> le ${date}.`,
        "Ouvre le chat pour voter : le match est validé quand tout le monde est d'accord.",
      ],
      ctaLabel: 'Voter',
      ctaUrl: `${APP_URL}/chat/${groupId}`,
    });

    await Promise.all(
      members
        .filter((m) => canEmail(m.user) && !online.has(m.user.id) && allow(`time:${groupId}:${m.user.id}`, TIME_COOLDOWN_MS))
        .map((m) => deliver(m.user.email, `${proposerName} propose ${time} (${date})`, html))
    );
  });
}

/** Tout le monde est d'accord sur l'horaire. */
function notifyMatchConfirmed({ groupId, time }) {
  return safely('horaire validé', async () => {
    const group = await prisma.matchGroup.findUnique({
      where: { id: groupId },
      include: { members: { include: { user: { select: USER_SELECT } } } },
    });
    if (!group) return;

    const date = formatDateLabel(group.date);
    const html = renderEmail({
      title: 'Horaire validé ✅',
      lines: [
        `Tout le monde est d'accord : <b>${date} à ${time}</b>.`,
        "Il ne reste plus qu'à réserver le terrain, puis à le confirmer dans le chat.",
      ],
      ctaLabel: 'Ouvrir le chat',
      ctaUrl: `${APP_URL}/chat/${groupId}`,
    });

    await Promise.all(
      group.members
        .filter((m) => canEmail(m.user) && allow(`ok:${groupId}:${m.user.id}`, ONCE_COOLDOWN_MS))
        .map((m) => deliver(m.user.email, `Horaire validé : ${date} à ${time}`, html))
    );
  });
}

/** Un joueur a écrit un message privé. `room` : la salle de la discussion privée. */
function notifyDirectMessage(io, { room, senderId, senderName, recipientId, content }) {
  return safely('message privé', async () => {
    const [recipient, online] = await Promise.all([
      prisma.user.findUnique({ where: { id: recipientId }, select: USER_SELECT }),
      connectedUserIds(io, room),
    ]);
    if (!canEmail(recipient) || online.has(recipientId)) return;
    if (!allow(`dm:${senderId}:${recipientId}`, MESSAGE_COOLDOWN_MS)) return;

    const html = renderEmail({
      title: `${escapeHtml(senderName)} t'a écrit`,
      lines: [`<b>${escapeHtml(senderName)}</b> : « ${escapeHtml(excerpt(content))} »`],
      ctaLabel: 'Répondre',
      ctaUrl: `${APP_URL}/dm/${senderId}?name=${encodeURIComponent(senderName)}`,
    });
    await deliver(recipient.email, `${senderName} t'a écrit sur Padel Match`, html);
  });
}

/** Un joueur invite quelqu'un à jouer en binôme : l'invité reçoit un email. */
function notifyDuoInvite(inviteId) {
  return safely('invitation en binôme', async () => {
    const invite = await prisma.duoInvite.findUnique({
      where: { id: inviteId },
      include: { from: { select: { ...USER_SELECT, level: true, region: true } }, to: { select: USER_SELECT } },
    });
    if (!invite || invite.status !== 'PENDING' || !canEmail(invite.to)) return;
    if (!allow(`duo-invite:${invite.id}`, ONCE_COOLDOWN_MS)) return;

    const html = renderEmail({
      title: `${escapeHtml(invite.from.name)} te propose de jouer en binôme`,
      lines: [
        `<b>${escapeHtml(invite.from.name)}</b> voudrait s'inscrire en binôme avec toi (niveau ${escapeHtml(invite.from.level || '?')} · ${escapeHtml(invite.from.region || '?')}).`,
        "Tu peux accepter ou refuser dans l'appli, dans l'onglet Messages. Rien ne se passe tant que tu n'as pas répondu.",
      ],
      ctaLabel: "Voir l'invitation",
      ctaUrl: `${APP_URL}/messages`,
    });
    await deliver(invite.to.email, `${invite.from.name} te propose de jouer en binôme`, html);
  });
}

/** L'invité a répondu : l'auteur de l'invitation reçoit un email. */
function notifyDuoReply(inviteId, accepted) {
  return safely('réponse à une invitation en binôme', async () => {
    const invite = await prisma.duoInvite.findUnique({
      where: { id: inviteId },
      include: { from: { select: USER_SELECT }, to: { select: USER_SELECT } },
    });
    if (!invite || !canEmail(invite.from)) return;

    const html = renderEmail({
      title: accepted ? `${escapeHtml(invite.to.name)} a accepté ton invitation` : `${escapeHtml(invite.to.name)} a refusé ton invitation`,
      lines: accepted
        ? [
            `Vous êtes inscrits en binôme, <b>${escapeHtml(invite.to.name)}</b> et toi.`,
            "Vous serez mis dans un groupe dès qu'un autre binôme de même niveau, même région et même horaire sera inscrit.",
          ]
        : [`<b>${escapeHtml(invite.to.name)}</b> ne souhaite pas jouer en binôme pour cette fois.`, "Tu peux inviter quelqu'un d'autre."],
      ctaLabel: accepted ? 'Voir mes groupes' : "Inviter quelqu'un d'autre",
      ctaUrl: `${APP_URL}${accepted ? '/matching' : '/duo'}`,
    });
    await deliver(
      invite.from.email,
      accepted ? `${invite.to.name} a accepté ton invitation en binôme` : `${invite.to.name} a refusé ton invitation en binôme`,
      html
    );
  });
}

module.exports = {
  notifyDuoInvite,
  notifyDuoReply,
  notifyGroupFull,
  notifyMatchCancelled,
  notifyGroupMessage,
  notifyTimeProposed,
  notifyMatchConfirmed,
  notifyDirectMessage,
  // exposés pour les tests
  _internals: { allow, escapeHtml, excerpt, canEmail, lastSent },
};
