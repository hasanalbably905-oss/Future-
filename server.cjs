'use strict';

// Future — خادم Node.js بدون أي حزم خارجية (Node 18 أو أحدث).
// الصفحة الرئيسية لا تُرسل إلا لمن لديه جلسة صالحة.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db.cjs');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.API_PORT) || Number(process.env.PORT) || 3000;
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1'; // فعّله خلف HTTPS
const ALLOW_REGISTRATION = process.env.ALLOW_REGISTRATION !== '0'; // 0 = إغلاق التسجيل
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // خلف Nginx أو ما يشبهه

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 10;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const EMAIL_FROM = process.env.EMAIL_FROM || '';
const oauthStates = new Map();
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const adminSessions = new Map();
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const VIP_EMAILS = new Set(['3mkm@gmail.com','uncle@gmail.com','hamd@gmail.com','yahya@gmail.com']);
const VIP_BOOTSTRAP_PASSWORD = process.env.VIP_BOOTSTRAP_PASSWORD || '00000000';
function isVip(email) { return VIP_EMAILS.has(String(email || '').toLowerCase()); }
function adminAccess(req, session) { return getAdminSession(req) || (session && isVip(session.email) ? { username: session.email, token: null, vip: true } : null); }
function adminCookie(token, maxAgeSeconds) {
  return `admin_sid=${token}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${maxAgeSeconds}` + (COOKIE_SECURE ? '; Secure' : '');
}
function getAdminSession(req) {
  const token = parseCookies(req).admin_sid;
  const record = token && adminSessions.get(token);
  if (!record || record.expires < Date.now()) {
    if (token) adminSessions.delete(token);
    return null;
  }
  return { token, username: record.username };
}
function safeEqualText(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}


const PUBLIC_DIR = path.join(__dirname, 'public');
function hashPassword(password, salt = crypto.randomBytes(16)) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) return reject(err);
      resolve({ salt: salt.toString('hex'), hash: key.toString('hex') });
    });
  });
}

async function verifyPassword(password, record) {
  const { hash } = await hashPassword(password, Buffer.from(record.salt, 'hex'));
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(record.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// سجل وهمي كي يستغرق التحقق نفس الوقت حتى لو البريد غير موجود
const DUMMY_RECORD = {
  salt: crypto.randomBytes(16).toString('hex'),
  hash: crypto.randomBytes(64).toString('hex'),
};

function publicBaseUrl(req) {
  const proto = String(req.headers['x-forwarded-proto'] || (COOKIE_SECURE ? 'https' : 'http')).split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!host || !/^[a-z0-9.:[\]-]+$/i.test(host)) throw httpError(400, 'تعذر تحديد عنوان الموقع');
  return `${proto}://${host}`;
}

async function sendResetEmail(email, link) {
  if (!RESEND_API_KEY || !EMAIL_FROM) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [email],
      subject: 'Reset your Future password',
      html: `<div style="font-family:Arial,sans-serif;background:#100d19;color:#f7f2ff;padding:32px;border-radius:16px"><h2>Reset your Future password</h2><p>Use the button below to choose a new password. This link expires in 30 minutes.</p><p><a href="${link}" style="display:inline-block;padding:13px 20px;background:#b89aff;color:#160d25;text-decoration:none;border-radius:8px;font-weight:bold">Reset password</a></p><p>If you did not request this, ignore this email.</p></div>`
    })
  });
  return response.ok;
}

function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

// ---------- الجلسات ----------
const crashRounds = new Map();
const minesRounds = new Map();

async function createSession(email) {
  const token = crypto.randomBytes(32).toString('hex');
  await db.createSession(token, email, Date.now() + SESSION_TTL_MS);
  await db.getPlayerWallets(email);
  return token;
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

async function getSession(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const session = await db.getSession(token);
  if (!session) return null;
  return { token, email: session.email };
}

function sessionCookie(token, maxAgeSeconds) {
  return (
    `sid=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}` +
    (COOKIE_SECURE ? '; Secure' : '')
  );
}

setInterval(() => {
  const now = Date.now();
  db.cleanup().catch((error) => console.error('[DB] Cleanup failed:', error));
  for (const [ip, a] of attempts) if (a.reset < now) attempts.delete(ip);
  for (const [state, r] of oauthStates) if (r.expires < now) oauthStates.delete(state);
  for (const [token, r] of adminSessions) if (r.expires < now) adminSessions.delete(token);
}, 60 * 60 * 1000).unref();

// ---------- الحد من المحاولات ----------
const attempts = new Map();

function clientIp(req) {
  if (TRUST_PROXY) {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || 'unknown';
}

function tooManyAttempts(ip) {
  const now = Date.now();
  let a = attempts.get(ip);
  if (!a || a.reset < now) {
    a = { count: 0, reset: now + RATE_WINDOW_MS };
    attempts.set(ip, a);
  }
  a.count += 1;
  return a.count > RATE_MAX_ATTEMPTS;
}

// ---------- أدوات الطلب والرد ----------
const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; " +
    "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}

function sendJson(res, status, payload, headers = {}) {
  send(res, status, JSON.stringify(payload), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
}

async function sendFile(res, name, type, headers = {}) {
  try {
    const content = await fs.promises.readFile(path.join(PUBLIC_DIR, name));
    send(res, 200, content, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
  } catch {
    sendJson(res, 404, { error: 'غير موجود' });
  }
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function readJson(req, limit = 10_000) {
  return new Promise((resolve, reject) => {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) {
      return reject(httpError(415, 'نوع الطلب غير مدعوم'));
    }
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(httpError(413, 'الطلب كبير جداً'));
        req.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(httpError(400, 'صيغة الطلب غير صحيحة'));
      }
    });
    req.on('error', reject);
  });
}

// يرفض الطلبات القادمة من موقع آخر (حماية إضافية فوق SameSite)
function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function cleanText(value, max) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= max ? text : null;
}

// ---------- المسارات ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const session = await getSession(req);

    if (req.method === 'POST' && !isSameOrigin(req)) {
      return sendJson(res, 403, { error: 'طلب مرفوض' });
    }

    switch (`${req.method} ${url.pathname}`) {
      case 'GET /api/admin/session': {
        const admin = adminAccess(req, session);
        return admin
          ? sendJson(res, 200, { authenticated: true, username: admin.username, vip: !!admin.vip })
          : sendJson(res, 401, { authenticated: false });
      }
      case 'POST /api/admin/login': {
        if (!ADMIN_USERNAME || !ADMIN_PASSWORD) return sendJson(res, 503, { error: 'Admin login is not configured on the server.' });
        if (tooManyAttempts('admin:' + clientIp(req))) return sendJson(res, 429, { error: 'Too many attempts. Try again later.' });
        const body = await readJson(req);
        const username = typeof body.username === 'string' ? body.username.slice(0, 80) : '';
        const password = typeof body.password === 'string' ? body.password.slice(0, 128) : '';
        if (!safeEqualText(username, ADMIN_USERNAME) || !safeEqualText(password, ADMIN_PASSWORD)) {
          return sendJson(res, 401, { error: 'Invalid admin username or password.' });
        }
        const token = crypto.randomBytes(32).toString('hex');
        adminSessions.set(token, { username: ADMIN_USERNAME, expires: Date.now() + ADMIN_SESSION_TTL_MS });
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': adminCookie(token, ADMIN_SESSION_TTL_MS / 1000) });
      }
      case 'POST /api/admin/logout': {
        const admin = getAdminSession(req);
        if (admin?.token) adminSessions.delete(admin.token);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': adminCookie('', 0) });
      }

      case 'GET /api/admin/overview': {
        if (!adminAccess(req, session)) return sendJson(res, 401, { error: 'Unauthorized' });
        return sendJson(res, 200, await db.adminOverview());
      }
      case 'GET /api/admin/users': {
        if (!adminAccess(req, session)) return sendJson(res, 401, { error: 'Unauthorized' });
        return sendJson(res, 200, { users: await db.adminListUsers(url.searchParams.get('q') || '') });
      }
      case 'GET /api/admin/transactions': {
        if (!adminAccess(req, session)) return sendJson(res, 401, { error: 'Unauthorized' });
        return sendJson(res, 200, { transactions: await db.adminListTransactions() });
      }
      case 'POST /api/admin/wallet': {
        const admin = adminAccess(req, session);
        if (!admin) return sendJson(res, 401, { error: 'Unauthorized' });
        const body = await readJson(req);
        const email = normalizeEmail(body.email);
        const action = ['add', 'subtract', 'set'].includes(body.action) ? body.action : null;
        const amount = Number(body.amount);
        if (!email || !action || !Number.isFinite(amount) || amount < 0 || amount > 1000000000 || (action !== 'set' && amount <= 0)) {
          return sendJson(res, 400, { error: 'Enter a valid email, action and amount.' });
        }
        const result = await db.adminAdjustBalance(email, action, Math.round(amount * 100) / 100, admin.username);
        if (!result) return sendJson(res, 404, { error: 'User not found.' });
        return sendJson(res, 200, result);
      }

      case 'GET /api/auth/config':
        return sendJson(res, 200, {
          googleEnabled: Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET),
          emailEnabled: Boolean(RESEND_API_KEY && EMAIL_FROM)
        });

      case 'GET /api/auth/google': {
        if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return sendJson(res, 503, { error: 'Google sign-in is not configured.' });
        const state = crypto.randomBytes(24).toString('hex');
        oauthStates.set(state, { expires: Date.now() + 10 * 60 * 1000 });
        const redirectUri = publicBaseUrl(req) + '/api/auth/google/callback';
        const query = new URLSearchParams({
          client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code',
          scope: 'openid email profile', state, prompt: 'select_account consent'
        });
        res.writeHead(302, { ...SECURITY_HEADERS, Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + query.toString(), 'Set-Cookie': `oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${COOKIE_SECURE ? '; Secure' : ''}`, 'Cache-Control': 'no-store' });
        return res.end();
      }

      case 'GET /api/auth/google/callback': {
        const state = url.searchParams.get('state');
        const stateRecord = state && oauthStates.get(state);
        if (!stateRecord || stateRecord.expires < Date.now() || parseCookies(req).oauth_state !== state) return sendJson(res, 400, { error: 'Google sign-in session expired. Please try again.' });
        oauthStates.delete(state);
        const code = url.searchParams.get('code');
        if (!code) return sendJson(res, 400, { error: 'Google sign-in was cancelled.' });
        const redirectUri = publicBaseUrl(req) + '/api/auth/google/callback';
        const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' })
        });
        const tokenData = await tokenResponse.json().catch(() => ({}));
        if (!tokenResponse.ok || !tokenData.access_token) return sendJson(res, 401, { error: 'Google could not verify this sign-in.' });
        const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { authorization: 'Bearer ' + tokenData.access_token } });
        const profile = await profileResponse.json().catch(() => ({}));
        const email = normalizeEmail(profile.email);
        if (!email || profile.verified_email !== true) return sendJson(res, 403, { error: 'A verified Google email is required.' });
        if (!(await db.getUser(email))) {
          if (!ALLOW_REGISTRATION) return sendJson(res, 403, { error: 'New accounts are currently disabled.' });
          const record = await hashPassword(crypto.randomBytes(32).toString('hex'));
          await db.createUser(email, { ...record, createdAt: new Date().toISOString(), provider: 'google' });
        }
        const token = await createSession(email);
        res.writeHead(302, { ...SECURITY_HEADERS, Location: '/', 'Set-Cookie': [sessionCookie(token, SESSION_TTL_MS / 1000), `oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${COOKIE_SECURE ? '; Secure' : ''}`], 'Cache-Control': 'no-store' });
        return res.end();
      }

      case 'POST /api/password/forgot': {
        if (!RESEND_API_KEY || !EMAIL_FROM) return sendJson(res, 503, { error: 'Password reset email is not configured yet.' });
        if (tooManyAttempts(clientIp(req))) return sendJson(res, 429, { error: 'Too many attempts. Try again later.' });
        const body = await readJson(req);
        const email = normalizeEmail(body.email);
        if (!email) return sendJson(res, 400, { error: 'Enter a valid email address.' });
        // Always return the same response to avoid revealing registered accounts.
        if (await db.getUser(email)) {
          const rawToken = crypto.randomBytes(32).toString('hex');
          const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
          await db.createResetToken(tokenHash, email, Date.now() + 30 * 60 * 1000);
          const link = publicBaseUrl(req) + '/?reset=' + encodeURIComponent(rawToken);
          try {
            const sent = await sendResetEmail(email, link);
            if (!sent) { await db.deleteResetToken(tokenHash); return sendJson(res, 502, { error: 'Could not send the reset email. Please try again later.' }); }
          } catch {
            await db.deleteResetToken(tokenHash);
            return sendJson(res, 502, { error: 'Could not send the reset email. Please try again later.' });
          }
        }
        return sendJson(res, 200, { ok: true, message: 'If that email is registered, a reset link has been sent.' });
      }

      case 'POST /api/password/reset': {
        const body = await readJson(req);
        const rawToken = typeof body.token === 'string' ? body.token : '';
        const password = body.password;
        if (typeof password !== 'string' || password.length < 8 || password.length > 128) return sendJson(res, 400, { error: 'Password must be 8–128 characters.' });
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const record = await db.getResetToken(tokenHash);
        if (!record || record.expires < Date.now()) {
          await db.deleteResetToken(tokenHash);
          return sendJson(res, 400, { error: 'This reset link is invalid or expired.' });
        }
        const hashed = await hashPassword(password);
        await db.updatePassword(record.email, hashed);
        await db.deleteResetToken(tokenHash);
        await db.deleteResetTokensByEmail(record.email);
        await db.deleteSessionsByEmail(record.email);
        return sendJson(res, 200, { ok: true });
      }
      case 'GET /':
        return session
          ? sendFile(res, 'app.html', 'text/html; charset=utf-8')
          : sendFile(res, 'login.html', 'text/html; charset=utf-8');

      case 'GET /login.js':
        return sendFile(res, 'login.js', 'text/javascript; charset=utf-8');

      case 'GET /app.js':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendFile(res, 'app.js', 'text/javascript; charset=utf-8');

      case 'GET /casino.css':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendFile(res, 'casino.css', 'text/css; charset=utf-8');

      case 'GET /crash.js':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendFile(res, 'crash.js', 'text/javascript; charset=utf-8');

      case 'GET /keno.js':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendFile(res, 'keno.js', 'text/javascript; charset=utf-8');

      case 'GET /games/crash':
        if (!session) { res.writeHead(302, { Location: '/' }); return res.end(); }
        return sendFile(res, 'crash.html', 'text/html; charset=utf-8');

      case 'GET /games/keno':
        if (!session) return sendFile(res, 'login.html', 'text/html; charset=utf-8');
        return sendFile(res, 'keno.html', 'text/html; charset=utf-8');

      case 'GET /api/me': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const account = await db.getUser(session.email);
        return sendJson(res, 200, { email: session.email, createdAt: account?.createdAt || null, provider: account?.provider || 'email', displayName: account?.displayName || '', isVip: isVip(session.email), isAdmin: isVip(session.email) });
      }

      case 'POST /api/account/profile': {
        if (!session) return sendJson(res, 401, { error: 'Please sign in first.' });
        const body = await readJson(req);
        const displayName = cleanText(body.displayName, 32).replace(/\s+/g, ' ');
        if (!displayName || displayName.length < 2) return sendJson(res, 400, { error: 'Display name must be 2–32 characters.' });
        const updated = await db.updateProfile(session.email, displayName);
        if (!updated) return sendJson(res, 404, { error: 'Account not found. Please sign in again.' });
        return sendJson(res, 200, { ok: true, displayName });
      }

      case 'GET /api/account/summary': {
        if (!session) return sendJson(res, 401, { error: 'Please sign in first.' });
        const account = await db.getUser(session.email);
        const history = (await db.adminListTransactions()).filter(tx => tx.email === session.email).slice(0, 50);
        return sendJson(res, 200, { email: session.email, createdAt: account?.createdAt || null, provider: account?.provider || 'email', displayName: account?.displayName || '', isVip: isVip(session.email), isAdmin: isVip(session.email), balance: await db.getBalance(session.email), transactions: history });
      }

      case 'GET /api/wallet': {
        if (!session) return sendJson(res, 401, { error: 'Please sign in first.' });
        const [assets, transfers] = await Promise.all([db.getPlayerWallets(session.email), db.listPlayerTransfers(session.email)]);
        return sendJson(res, 200, { balance: await db.getBalance(session.email), currency: 'USD', mode: 'demo', assets, transfers });
      }

      case 'POST /api/wallet/transfer': {
        if (!session) return sendJson(res, 401, { error: 'Please sign in first.' });
        const body = await readJson(req);
        const currency = typeof body.currency === 'string' ? body.currency.toUpperCase() : '';
        const address = cleanText(body.address, 100);
        const amount = Number(body.amount);
        if (!address || !Number.isFinite(amount)) return sendJson(res, 400, { error: 'Enter a valid recipient wallet address and amount.' });
        const result = await db.transferPlayerCurrency(session.email, address, currency, amount);
        return sendJson(res, 200, result);
      }

      case 'GET /api/games/crash/status': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const round = crashRounds.get(session.email);
        if (!round) return sendJson(res, 404, { error: 'لا توجد جولة نشطة' });
        const elapsed = (Date.now() - round.startedAt) / 1000;
        const multiplier = Math.exp(elapsed * 0.115);
        if (multiplier >= round.crashAt) {
          crashRounds.delete(session.email);
          return sendJson(res, 200, { crashed: true, multiplier: round.crashAt, balance: await db.getBalance(session.email) });
        }
        return sendJson(res, 200, { crashed: false, multiplier, balance: await db.getBalance(session.email) });
      }

      case 'POST /api/games/crash/start': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const body = await readJson(req);
        const bet = Number(body.bet);
        if (!Number.isFinite(bet) || bet < 0.10 || bet > 100000 || Math.round(bet * 100) !== bet * 100) {
          return sendJson(res, 400, { error: 'الرهان يجب أن يكون بين $0.10 و$100,000 وبحد أقصى سنتين عشريين' });
        }
        const old = crashRounds.get(session.email);
        if (old && Date.now() - old.startedAt < 10 * 60 * 1000 && Math.exp((Date.now() - old.startedAt) / 1000 * 0.115) < old.crashAt) {
          return sendJson(res, 409, { error: 'لديك جولة Crash نشطة بالفعل' });
        }
        crashRounds.delete(session.email);
        if (!await db.debit(session.email, bet)) return sendJson(res, 400, { error: 'رصيدك التجريبي غير كافٍ' });
        // Server-side crash point; the browser never chooses or controls this value.
        const r = crypto.randomInt(1, 1000000) / 1000000;
        const crashAt = Math.max(1.01, Math.min(30, 1 / (1 - r)));
        const roundId = crypto.randomBytes(16).toString('hex');
        const startedAt = Date.now();
        crashRounds.set(session.email, { roundId, bet, crashAt, startedAt });
        return sendJson(res, 200, { roundId, startedAt, balance: await db.getBalance(session.email) });
      }

      case 'POST /api/games/crash/cashout': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const body = await readJson(req);
        const round = crashRounds.get(session.email);
        if (!round || body.roundId !== round.roundId) return sendJson(res, 404, { error: 'جولة Crash غير موجودة' });
        const elapsed = (Date.now() - round.startedAt) / 1000;
        const multiplier = Math.exp(elapsed * 0.115);
        if (multiplier >= round.crashAt) {
          crashRounds.delete(session.email);
          return sendJson(res, 409, { error: 'انفجرت الجولة قبل تثبيت السحب', crashed: true, crashAt: round.crashAt, multiplier: round.crashAt });
        }
        const payout = Math.floor(round.bet * multiplier * 100) / 100;
        await db.credit(session.email, payout);
        crashRounds.delete(session.email);
        return sendJson(res, 200, { multiplier, payout, balance: await db.getBalance(session.email) });
      }

      case 'POST /api/games/keno/play': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const body = await readJson(req);
        const bet = Number(body.bet);
        const picks = body.picks;
        if (!Number.isFinite(bet) || bet < 0.10 || bet > 100000 || Math.round(bet * 100) !== bet * 100) {
          return sendJson(res, 400, { error: 'الرهان يجب أن يكون بين $0.10 و$100,000 وبحد أقصى سنتين عشريين' });
        }
        if (!Array.isArray(picks) || picks.length < 1 || picks.length > 10 || picks.some(n => !Number.isInteger(n) || n < 1 || n > 40) || new Set(picks).size !== picks.length) {
          return sendJson(res, 400, { error: 'اختر من رقم واحد إلى 10 أرقام مختلفة بين 1 و40' });
        }
        if (!await db.debit(session.email, bet)) return sendJson(res, 400, { error: 'رصيدك التجريبي غير كافٍ' });
        const pool = Array.from({ length: 40 }, (_, i) => i + 1);
        for (let i = pool.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        const drawn = pool.slice(0, 10).sort((a, b) => a - b);
        const hits = picks.filter(n => drawn.includes(n)).length;
        // Low-risk demo paytable: lower, steadier multipliers.
        const paytable = {
          1: [0, 1.5],
          2: [0, 0, 3],
          3: [0, 0, 1, 5],
          4: [0, 0, 0.5, 2, 8],
          5: [0, 0, 0.5, 1.5, 5, 15],
          6: [0, 0, 0.5, 1.2, 3, 8, 20],
          7: [0, 0, 0.3, 1, 2.5, 6, 15, 30],
          8: [0, 0, 0.3, 0.8, 2, 5, 10, 22, 45],
          9: [0, 0, 0.2, 0.7, 1.5, 4, 8, 16, 35, 65],
          10: [0, 0, 0.2, 0.5, 1.2, 3, 6, 12, 25, 50, 90]
        };
        const multiplier = paytable[picks.length][hits] || 0;
        const payout = Math.floor(bet * multiplier * 100) / 100;
        if (payout > 0) await db.credit(session.email, payout);
        return sendJson(res, 200, { drawn, hits, multiplier, payout, balance: await db.getBalance(session.email) });
      }


      case 'GET /api/games/mines/status': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const round = minesRounds.get(session.email);
        if (!round) return sendJson(res, 200, { active: false, balance: await db.getBalance(session.email) });
        let probability = 1;
        for (let i = 0; i < round.revealed.size; i++) probability *= (25 - round.mineCount - i) / (25 - i);
        const multiplier = round.revealed.size ? Math.floor((0.99 / probability) * 100) / 100 : 1;
        return sendJson(res, 200, { active: true, bet: round.bet, mineCount: round.mineCount, revealed: [...round.revealed], safe: round.revealed.size, multiplier, cashout: Math.floor(round.bet * multiplier * 100) / 100, balance: await db.getBalance(session.email) });
      }
      case 'POST /api/games/mines/start': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const body = await readJson(req);
        const bet = Number(body.bet), mineCount = Number(body.mineCount);
        if (!Number.isFinite(bet) || bet < 0.10 || bet > 100000 || Math.round(bet * 100) !== bet * 100) return sendJson(res, 400, { error: 'Enter a valid bet.' });
        if (!Number.isInteger(mineCount) || mineCount < 1 || mineCount > 24) return sendJson(res, 400, { error: 'Choose 1–24 mines.' });
        if (minesRounds.has(session.email)) return sendJson(res, 409, { error: 'Finish your active Mines round first.' });
        if (!await db.debit(session.email, bet)) return sendJson(res, 400, { error: 'Insufficient demo balance.' });
        const positions = new Set();
        while (positions.size < mineCount) positions.add(crypto.randomInt(25));
        const round = { bet, mineCount, positions, revealed: new Set(), startedAt: Date.now() };
        minesRounds.set(session.email, round);
        return sendJson(res, 200, { safeCount: 25 - mineCount, balance: await db.getBalance(session.email) });
      }
      case 'POST /api/games/mines/reveal': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const body = await readJson(req), index = Number(body.index), round = minesRounds.get(session.email);
        if (!round) return sendJson(res, 404, { error: 'No active Mines round.' });
        if (!Number.isInteger(index) || index < 0 || index > 24 || round.revealed.has(index)) return sendJson(res, 400, { error: 'Invalid tile.' });
        if (round.positions.has(index)) {
          minesRounds.delete(session.email);
          return sendJson(res, 200, { mine: true, index, minePositions: [...round.positions], revealed: [...round.revealed], balance: await db.getBalance(session.email) });
        }
        round.revealed.add(index);
        const safe = round.revealed.size;
        let probability = 1;
        for (let i = 0; i < safe; i++) probability *= (25 - round.mineCount - i) / (25 - i);
        const multiplier = Math.floor((0.99 / probability) * 100) / 100;
        return sendJson(res, 200, { mine: false, index, safe, multiplier, cashout: Math.floor(round.bet * multiplier * 100) / 100 });
      }
      case 'POST /api/games/mines/cashout': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const round = minesRounds.get(session.email);
        if (!round || round.revealed.size < 1) return sendJson(res, 400, { error: 'Reveal at least one safe tile first.' });
        let probability = 1;
        for (let i = 0; i < round.revealed.size; i++) probability *= (25 - round.mineCount - i) / (25 - i);
        const multiplier = Math.floor((0.99 / probability) * 100) / 100;
        const payout = Math.floor(round.bet * multiplier * 100) / 100;
        await db.credit(session.email, payout);
        minesRounds.delete(session.email);
        return sendJson(res, 200, { payout, multiplier, balance: await db.getBalance(session.email) });
      }
      case 'POST /api/games/plinko/play': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const body = await readJson(req), bet = Number(body.bet), rows = Number(body.rows), risk = String(body.risk || 'medium');
        if (!Number.isFinite(bet) || bet < 0.10 || bet > 100000 || Math.round(bet * 100) !== bet * 100) return sendJson(res, 400, { error: 'Enter a valid bet.' });
        if (![8, 12, 16].includes(rows) || !['low','medium','high'].includes(risk)) return sendJson(res, 400, { error: 'Invalid Plinko settings.' });
        if (!await db.debit(session.email, bet)) return sendJson(res, 400, { error: 'Insufficient demo balance.' });
        let slot = 0;
        for (let i = 0; i < rows; i++) if (crypto.randomInt(2) === 1) slot++;
        const p = Array.from({length: rows + 1}, (_,k) => {
          let c = 1; for (let j=1;j<=k;j++) c = c * (rows-j+1) / j;
          return c / Math.pow(2, rows);
        });
        const riskPower = risk === 'low' ? 0.52 : risk === 'medium' ? 0.78 : 1.04;
        const raw = Math.pow(0.97 / p[slot], riskPower);
        const expected = p.reduce((sum, probability) => sum + probability * Math.pow(0.97 / probability, riskPower), 0);
        const multiplier = Math.max(0, Math.floor((raw * (0.97 / expected)) * 100) / 100);
        const payout = Math.floor(bet * multiplier * 100) / 100;
        if (payout > 0) await db.credit(session.email, payout);
        return sendJson(res, 200, { slot, rows, risk, multiplier, payout, balance: await db.getBalance(session.email) });
      }
      case 'POST /api/games/slide/play': {
        if (!session) return sendJson(res, 401, { error: 'Sign in first.' });
        const body = await readJson(req), bet = Number(body.bet), target = Number(body.target);
        if (!Number.isFinite(bet) || bet < 0.10 || bet > 100000 || Math.round(bet * 100) !== bet * 100) return sendJson(res, 400, { error: 'Enter a valid bet.' });
        if (!Number.isFinite(target) || target < 1.01 || target > 100000 || Math.round(target * 100) !== target * 100) return sendJson(res, 400, { error: 'Target must be between 1.01x and 100,000x.' });
        if (!await db.debit(session.email, bet)) return sendJson(res, 400, { error: 'Insufficient demo balance.' });
        const random = crypto.randomBytes(4).readUInt32BE(0) / 0x100000000;
        const result = Math.max(1, Math.min(100000, Math.floor((1 / ((1 - random) * 1.02)) * 100) / 100));
        const won = result >= target;
        const payout = won ? Math.floor(bet * target * 100) / 100 : 0;
        if (payout > 0) await db.credit(session.email, payout);
        return sendJson(res, 200, { result, target, won, payout, balance: await db.getBalance(session.email) });
      }

      case 'POST /api/register': {
        if (!ALLOW_REGISTRATION) return sendJson(res, 403, { error: 'إنشاء الحسابات مغلق حالياً' });
        if (tooManyAttempts(clientIp(req))) {
          return sendJson(res, 429, { error: 'محاولات كثيرة. حاول بعد ربع ساعة' });
        }
        const body = await readJson(req);
        const email = normalizeEmail(body.email);
        const password = body.password;
        if (!email) return sendJson(res, 400, { error: 'اكتب بريداً إلكترونياً صحيحاً' });
        if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
          return sendJson(res, 400, { error: 'كلمة المرور يجب أن تكون بين 8 و128 حرفاً' });
        }
        if (await db.getUser(email)) return sendJson(res, 409, { error: 'هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك' });

        const record = await hashPassword(password);
        const created = await db.createUser(email, { ...record, createdAt: new Date().toISOString() });
        if (!created) return sendJson(res, 409, { error: 'هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك' });

        const token = await createSession(email);
        return sendJson(res, 201, { ok: true }, { 'Set-Cookie': sessionCookie(token, SESSION_TTL_MS / 1000) });
      }

      case 'POST /api/login': {
        if (tooManyAttempts(clientIp(req))) {
          return sendJson(res, 429, { error: 'محاولات كثيرة. حاول بعد ربع ساعة' });
        }
        const body = await readJson(req);
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password.slice(0, 128) : '';
        const record = email ? await db.getUser(email) : null;
        const valid = await verifyPassword(password, record || DUMMY_RECORD);
        if (!record || !valid) {
          return sendJson(res, 401, { error: 'البريد أو كلمة المرور غير صحيحة' });
        }
        const token = await createSession(email);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(token, SESSION_TTL_MS / 1000) });
      }

      case 'POST /api/account/password': {
        if (!session) return sendJson(res, 401, { error: 'Please sign in first.' });
        if (tooManyAttempts(clientIp(req))) return sendJson(res, 429, { error: 'Too many attempts. Try again later.' });
        const body = await readJson(req);
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword.slice(0, 128) : '';
        const newPassword = body.newPassword;
        if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
          return sendJson(res, 400, { error: 'New password must be 8–128 characters.' });
        }
        const record = await db.getUser(session.email);
        if (!record || !record.hash || !record.salt || !(await verifyPassword(currentPassword, record))) {
          return sendJson(res, 400, { error: 'Current password is incorrect or this account uses Google sign-in.' });
        }
        const hashed = await hashPassword(newPassword);
        await db.updatePassword(session.email, hashed);
        await db.deleteResetTokensByEmail(session.email);
        return sendJson(res, 200, { ok: true });
      }
      case 'POST /api/logout':
        if (session) await db.deleteSession(session.token);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });

      case 'POST /api/contact': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const body = await readJson(req);
        const name = cleanText(body.name, 100);
        const message = cleanText(body.message, 2000);
        if (!name || !message) {
          return sendJson(res, 400, { error: 'اكتب الاسم والرسالة (الرسالة حتى 2000 حرف)' });
        }
        await db.addContact(session.email, name, message);
        return sendJson(res, 201, { ok: true });
      }

      default:
        return sendJson(res, 404, { error: 'غير موجود' });
    }
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) {
      sendJson(res, status, { error: status === 500 ? 'خطأ في الخادم' : err.message });
    }
  }
});

db.init().then(async () => {
  for (const email of VIP_EMAILS) {
    if (!(await db.getUser(email))) {
      const record = await hashPassword(VIP_BOOTSTRAP_PASSWORD);
      await db.createUser(email, { ...record, createdAt: new Date().toISOString(), provider: 'email' });
    }
  }
  server.listen(PORT, HOST, () => {
    console.log(`Future يعمل على http://${HOST}:${PORT}`);
  });
}).catch((error) => {
  console.error('[DB] Database initialization failed:', error);
  process.exit(1);
});
