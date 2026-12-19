'use strict';

// Future — خادم Node.js بدون أي حزم خارجية (Node 18 أو أحدث).
// الصفحة الرئيسية لا تُرسل إلا لمن لديه جلسة صالحة.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const wallet = require('./wallet.cjs');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.API_PORT) || Number(process.env.PORT) || 3000;
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1'; // فعّله خلف HTTPS
const ALLOW_REGISTRATION = process.env.ALLOW_REGISTRATION !== '0'; // 0 = إغلاق التسجيل
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // خلف Nginx أو ما يشبهه

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 10;

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.jsonl');

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- المستخدمون ----------
let users = {};
try {
  users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
} catch {
  users = {};
}

function saveUsers() {
  const tmp = USERS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, USERS_FILE);
}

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

function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

// ---------- الجلسات (في الذاكرة) ----------
const sessions = new Map();
const crashRounds = new Map();

function createSession(email) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { email, expires: Date.now() + SESSION_TTL_MS });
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

function getSession(req) {
  const token = parseCookies(req).sid;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expires < Date.now()) {
    sessions.delete(token);
    return null;
  }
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
  for (const [token, s] of sessions) if (s.expires < now) sessions.delete(token);
  for (const [ip, a] of attempts) if (a.reset < now) attempts.delete(ip);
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
    const session = getSession(req);

    if (req.method === 'POST' && !isSameOrigin(req)) {
      return sendJson(res, 403, { error: 'طلب مرفوض' });
    }

    switch (`${req.method} ${url.pathname}`) {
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

      case 'GET /api/me':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendJson(res, 200, { email: session.email });

      case 'GET /api/wallet': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendJson(res, 200, { balance: wallet.getBalance(session.email), currency: 'USD', mode: 'demo' });
      }

      case 'GET /api/games/crash/status': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const round = crashRounds.get(session.email);
        if (!round) return sendJson(res, 404, { error: 'لا توجد جولة نشطة' });
        const elapsed = (Date.now() - round.startedAt) / 1000;
        const multiplier = Math.exp(elapsed * 0.115);
        if (multiplier >= round.crashAt) {
          crashRounds.delete(session.email);
          return sendJson(res, 200, { crashed: true, multiplier: round.crashAt, balance: wallet.getBalance(session.email) });
        }
        return sendJson(res, 200, { crashed: false, multiplier, balance: wallet.getBalance(session.email) });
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
        if (!wallet.debit(session.email, bet)) return sendJson(res, 400, { error: 'رصيدك التجريبي غير كافٍ' });
        // Server-side crash point; the browser never chooses or controls this value.
        const r = Math.random();
        const crashAt = Math.max(1.01, Math.min(30, 1 / (1 - r)));
        const roundId = crypto.randomBytes(16).toString('hex');
        const startedAt = Date.now();
        crashRounds.set(session.email, { roundId, bet, crashAt, startedAt });
        return sendJson(res, 200, { roundId, startedAt, balance: wallet.getBalance(session.email) });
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
        wallet.credit(session.email, payout);
        crashRounds.delete(session.email);
        return sendJson(res, 200, { multiplier, payout, balance: wallet.getBalance(session.email) });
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
        if (!wallet.debit(session.email, bet)) return sendJson(res, 400, { error: 'رصيدك التجريبي غير كافٍ' });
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
        if (payout > 0) wallet.credit(session.email, payout);
        return sendJson(res, 200, { drawn, hits, multiplier, payout, balance: wallet.getBalance(session.email) });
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
        if (users[email]) return sendJson(res, 409, { error: 'هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك' });

        const record = await hashPassword(password);
        if (users[email]) return sendJson(res, 409, { error: 'هذا البريد مسجّل مسبقاً. سجّل الدخول بدلاً من ذلك' });
        users[email] = { ...record, createdAt: new Date().toISOString() };
        saveUsers();

        const token = createSession(email);
        return sendJson(res, 201, { ok: true }, { 'Set-Cookie': sessionCookie(token, SESSION_TTL_MS / 1000) });
      }

      case 'POST /api/login': {
        if (tooManyAttempts(clientIp(req))) {
          return sendJson(res, 429, { error: 'محاولات كثيرة. حاول بعد ربع ساعة' });
        }
        const body = await readJson(req);
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password.slice(0, 128) : '';
        const record = email ? users[email] : null;
        const valid = await verifyPassword(password, record || DUMMY_RECORD);
        if (!record || !valid) {
          return sendJson(res, 401, { error: 'البريد أو كلمة المرور غير صحيحة' });
        }
        const token = createSession(email);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(token, SESSION_TTL_MS / 1000) });
      }

      case 'POST /api/logout':
        if (session) sessions.delete(session.token);
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });

      case 'POST /api/contact': {
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        const body = await readJson(req);
        const name = cleanText(body.name, 100);
        const message = cleanText(body.message, 2000);
        if (!name || !message) {
          return sendJson(res, 400, { error: 'اكتب الاسم والرسالة (الرسالة حتى 2000 حرف)' });
        }
        const line = JSON.stringify({ at: new Date().toISOString(), from: session.email, name, message });
        await fs.promises.appendFile(MESSAGES_FILE, line + '\n', { mode: 0o600 });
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

server.listen(PORT, HOST, () => {
  console.log(`Future يعمل على http://${HOST}:${PORT}`);
});
