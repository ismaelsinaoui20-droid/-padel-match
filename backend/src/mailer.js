const { randomUUID } = require('crypto');
const https = require('https');

const SENDER = 'Padel Match <padelmatch30@gmail.com>';

// Jeton d'accès Gmail gardé en mémoire : évite de le redemander à Google pour chaque email.
let cachedToken = null; // { value, expiresAt }

function httpsRequest(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const body = new URLSearchParams({
    client_id: process.env.GMAIL_CLIENT_ID,
    client_secret: process.env.GMAIL_CLIENT_SECRET,
    refresh_token: process.env.GMAIL_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  }).toString();

  const { data } = await httpsRequest(
    {
      hostname: 'oauth2.googleapis.com',
      path: '/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
      },
    },
    body
  );

  let parsed;
  try {
    parsed = JSON.parse(data);
  } catch {
    throw new Error('Token error: réponse illisible');
  }
  if (parsed.error) throw new Error(`Token error: ${parsed.error_description || parsed.error}`);

  // On garde le jeton un peu moins longtemps que sa durée de vie réelle.
  cachedToken = { value: parsed.access_token, expiresAt: Date.now() + Math.max(0, (parsed.expires_in || 3600) - 120) * 1000 };
  return cachedToken.value;
}

/** Retire les retours à la ligne d'une valeur d'en-tête (un nom de joueur ne doit pas pouvoir injecter d'en-têtes). */
function cleanHeader(value) {
  return String(value).replace(/[\r\n]+/g, ' ').trim();
}

const base64Lines = (text) => Buffer.from(text, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');

/** Version texte d'un email HTML. */
function htmlToText(html) {
  return html
    .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs, '$2 : $1')
    .replace(/<\/(p|div|h\d)>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Message email complet (RFC 2822) : sujet encodé en UTF-8, textes en base64 pour garder les accents.
 * Il contient une version texte ET une version HTML : les anti-spams (Hotmail, Yahoo...) se méfient du HTML seul.
 */
function buildRawMessage({ to, subject, html }) {
  const boundary = `padel-${randomUUID()}`;
  const part = (type, content) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=utf-8`,
    'Content-Transfer-Encoding: base64',
    '',
    base64Lines(content),
  ];
  return [
    `From: ${SENDER}`,
    `To: ${cleanHeader(to)}`,
    `Subject: =?UTF-8?B?${Buffer.from(cleanHeader(subject), 'utf8').toString('base64')}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    ...part('text/plain', htmlToText(html)),
    ...part('text/html', html),
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

async function sendEmail({ to, subject, html }) {
  const raw = Buffer.from(buildRawMessage({ to, subject, html })).toString('base64url');
  const body = JSON.stringify({ raw });

  for (let attempt = 0; attempt < 2; attempt++) {
    const accessToken = await getAccessToken();
    const { status, data } = await httpsRequest(
      {
        hostname: 'gmail.googleapis.com',
        path: '/gmail/v1/users/me/messages/send',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      body
    );

    if (status === 401 && attempt === 0) {
      cachedToken = null; // jeton refusé : on en redemande un et on réessaie une fois
      continue;
    }
    if (status >= 400) throw Object.assign(new Error(`Gmail API error ${status}: ${data}`), { status });
    return;
  }
}

/** Email avec un code à 6 chiffres. */
function sendCodeEmail({ to, subject, intro, code }) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
      <h2 style="color: #FF8A3D;">Padel Match</h2>
      <p>${intro}</p>
      <p>Voici ton code à 6 chiffres (valable 15 minutes) :</p>
      <div style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #FF8A3D; margin: 24px 0;">
        ${code}
      </div>
      <p>Si tu n'as pas fait cette demande, ignore cet email.</p>
    </div>
  `;
  return sendEmail({ to, subject, html });
}

function sendPasswordResetEmail(to, code) {
  const intro = 'Tu as demandé à réinitialiser ton mot de passe.';
  return sendCodeEmail({ to, code, intro, subject: `Padel Match : ton code est ${code}` });
}

function sendVerificationEmail(to, code) {
  const intro = 'Bienvenue ! Confirme ton adresse email pour terminer ton inscription.';
  return sendCodeEmail({ to, code, intro, subject: `Padel Match : ton code est ${code}` });
}

module.exports = { sendEmail, sendPasswordResetEmail, sendVerificationEmail, buildRawMessage };
