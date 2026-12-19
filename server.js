'use strict';

// Future — خادم Node.js بدون أي حزم خارجية (Node 18 أو أحدث).
// الصفحة الرئيسية لا تُرسل إلا لمن لديه جلسة صالحة.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1' || process.env.NODE_ENV === 'production'; // HTTPS على الاستضافة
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
      case 'GET /health':
        return sendJson(res, 200, { ok: true, service: 'Future' });

      case 'GET /':
        return session
          ? sendFile(res, 'app.html', 'text/html; charset=utf-8')
          : sendFile(res, 'login.html', 'text/html; charset=utf-8');

      case 'GET /login.js':
        return sendFile(res, 'login.js', 'text/javascript; charset=utf-8');

      case 'GET /app.js':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendFile(res, 'app.js', 'text/javascript; charset=utf-8');

      case 'GET /api/me':
        if (!session) return sendJson(res, 401, { error: 'سجّل الدخول أولاً' });
        return sendJson(res, 200, { email: session.email });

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
