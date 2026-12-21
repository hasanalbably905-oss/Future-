'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.join(__dirname, 'data');
const FALLBACK_FILE = path.join(DATA_DIR, 'fallback-db.json');
fs.mkdirSync(DATA_DIR, { recursive: true });
let fallback = { users: {}, sessions: {}, resetTokens: {}, wallets: {}, contacts: [], transactions: [], migrations: {} };
function saveFallback() {
  const tmp = FALLBACK_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(fallback), { mode: 0o600 });
  fs.renameSync(tmp, FALLBACK_FILE);
}
try { fallback = { ...fallback, ...JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8')) }; } catch { saveFallback(); }

function readLegacyJson(file) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')); }
  catch { return {}; }
}
function importLegacyFallback() {
  const oldUsers = readLegacyJson('users.json');
  const oldWallets = readLegacyJson('demo-wallets.json');
  for (const [email, record] of Object.entries(oldUsers)) {
    if (!fallback.users[email] && record && record.hash && record.salt) fallback.users[email] = record;
  }
  for (const [email, balance] of Object.entries(oldWallets)) {
    if (!Object.hasOwn(fallback.wallets, email)) fallback.wallets[email] = Number(balance) || 0;
  }
  saveFallback();
}
if (!process.env.DATABASE_URL) {
  importLegacyFallback();
  // One-time reset: preserve accounts and sessions, but clear every existing wallet.
  if (!fallback.migrations.walletsResetV1) {
    for (const email of Object.keys(fallback.wallets)) fallback.wallets[email] = 0;
    fallback.migrations.walletsResetV1 = true;
    saveFallback();
  }
}

const hasDatabase = Boolean(process.env.DATABASE_URL);
let pool = null;
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');

async function init() {
  if (!hasDatabase) {
    console.warn('[DB] DATABASE_URL missing; using local JSON fallback. Add PostgreSQL DATABASE_URL for persistent production storage.');
    return;
  }
  const { Pool } = require('pg');
  pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: false }, max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 });
  await pool.query("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), provider TEXT NOT NULL DEFAULT 'email', password_updated_at TIMESTAMPTZ, display_name TEXT NOT NULL DEFAULT ''); ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT ''; CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE INDEX IF NOT EXISTS sessions_email_idx ON sessions(email); CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at); CREATE TABLE IF NOT EXISTS password_reset_tokens (token_hash TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL); CREATE TABLE IF NOT EXISTS demo_wallets (email TEXT PRIMARY KEY REFERENCES users(email) ON DELETE CASCADE, balance NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance >= 0)); CREATE TABLE IF NOT EXISTS contact_messages (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE, name TEXT NOT NULL, message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS admin_wallet_transactions (id BIGSERIAL PRIMARY KEY, email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE, admin_username TEXT NOT NULL, action TEXT NOT NULL, amount NUMERIC(14,2) NOT NULL, old_balance NUMERIC(14,2) NOT NULL, new_balance NUMERIC(14,2) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());");

  await pool.query("CREATE TABLE IF NOT EXISTS player_currency_wallets (email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE, currency TEXT NOT NULL, address TEXT NOT NULL UNIQUE, balance NUMERIC(30,12) NOT NULL DEFAULT 0 CHECK (balance >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(email,currency)); CREATE TABLE IF NOT EXISTS player_currency_transfers (id BIGSERIAL PRIMARY KEY, sender_email TEXT NOT NULL REFERENCES users(email), receiver_email TEXT NOT NULL REFERENCES users(email), currency TEXT NOT NULL, amount NUMERIC(30,12) NOT NULL CHECK (amount > 0), wallet_address TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE INDEX IF NOT EXISTS player_currency_transfers_sender_idx ON player_currency_transfers(sender_email,created_at DESC); CREATE INDEX IF NOT EXISTS player_currency_transfers_receiver_idx ON player_currency_transfers(receiver_email,created_at DESC)");

  // Import existing JSON accounts and demo balances once; ON CONFLICT keeps this safe on every restart.
  const oldUsers = readLegacyJson('users.json');
  for (const [email, record] of Object.entries(oldUsers)) {
    if (record && record.hash && record.salt) {
      await pool.query('INSERT INTO users(email,password_hash,salt,created_at,provider) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING', [email, record.hash, record.salt, record.createdAt || new Date().toISOString(), record.provider || 'email']);
    }
  }
  const oldWallets = readLegacyJson('demo-wallets.json');
  for (const [email, balance] of Object.entries(oldWallets)) {
    await pool.query('INSERT INTO demo_wallets(email,balance) SELECT $1,$2 WHERE EXISTS (SELECT 1 FROM users WHERE email=$1) ON CONFLICT(email) DO NOTHING', [email, Number(balance) || 0]);
  }
  // Run the all-player balance reset only once; future balances survive restarts/deploys.
  await pool.query('CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const migration = await client.query("INSERT INTO app_migrations(name) VALUES('wallets_reset_v1') ON CONFLICT(name) DO NOTHING RETURNING name");
    await client.query('ALTER TABLE demo_wallets ALTER COLUMN balance SET DEFAULT 0');
    if (migration.rowCount === 1) await client.query('UPDATE demo_wallets SET balance=0');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  console.log('[DB] PostgreSQL connected; schema ready.');
}
async function getUser(email) {
  if (!pool) return fallback.users[email] || null;
  const { rows } = await pool.query('SELECT email, password_hash AS hash, salt, created_at AS "createdAt", provider, password_updated_at AS "passwordUpdatedAt", display_name AS "displayName" FROM users WHERE email=$1', [email]);
  return rows[0] || null;
}
async function createUser(email, record) {
  const d = { hash: record.hash, salt: record.salt, createdAt: record.createdAt || new Date().toISOString(), provider: record.provider || 'email', displayName: String(record.displayName || '') };
  if (!pool) { if (fallback.users[email]) return false; fallback.users[email] = d; saveFallback(); return true; }
  const r = await pool.query('INSERT INTO users(email,password_hash,salt,created_at,provider) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING', [email,d.hash,d.salt,d.createdAt,d.provider]);
  return r.rowCount === 1;
}
async function updateProfile(email, displayName) {
  const value = String(displayName || '').trim().replace(/\s+/g, ' ');
  if (!value || value.length > 32) return false;
  if (!pool) { if (!fallback.users[email]) return false; fallback.users[email] = { ...fallback.users[email], displayName: value }; saveFallback(); return true; }
  const r = await pool.query('UPDATE users SET display_name=$2 WHERE email=$1', [email, value]); return r.rowCount === 1;
}
async function updatePassword(email, record) {
  const now = new Date().toISOString();
  if (!pool) { if (!fallback.users[email]) return false; fallback.users[email] = {...fallback.users[email],hash:record.hash,salt:record.salt,passwordUpdatedAt:now}; saveFallback(); return true; }
  const r = await pool.query('UPDATE users SET password_hash=$2,salt=$3,password_updated_at=$4 WHERE email=$1',[email,record.hash,record.salt,now]); return r.rowCount === 1;
}
async function createSession(token,email,expires) {
  if (!pool) { fallback.sessions[tokenHash(token)]={email,expires}; saveFallback(); return; }
  await pool.query('INSERT INTO sessions(token_hash,email,expires_at) VALUES($1,$2,$3)',[tokenHash(token),email,new Date(expires)]);
}
async function getSession(token) {
  if (!pool) { const r=fallback.sessions[tokenHash(token)]; if(!r||r.expires<Date.now()) return null; return r; }
  const {rows}=await pool.query('SELECT email,expires_at AS expires FROM sessions WHERE token_hash=$1 AND expires_at>NOW()',[tokenHash(token)]);
  return rows[0]?{email:rows[0].email,expires:new Date(rows[0].expires).getTime()}:null;
}
async function deleteSession(token) {
  if(!token)return;
  if(!pool){delete fallback.sessions[tokenHash(token)];saveFallback();return;}
  await pool.query('DELETE FROM sessions WHERE token_hash=$1',[tokenHash(token)]);
}
async function deleteSessionsByEmail(email) {
  if(!pool){for(const [k,v] of Object.entries(fallback.sessions))if(v.email===email)delete fallback.sessions[k];saveFallback();return;}
  await pool.query('DELETE FROM sessions WHERE email=$1',[email]);
}
async function createResetToken(hash,email,expires) {
  if(!pool){fallback.resetTokens[hash]={email,expires};saveFallback();return;}
  await pool.query('INSERT INTO password_reset_tokens(token_hash,email,expires_at) VALUES($1,$2,$3) ON CONFLICT(token_hash) DO UPDATE SET email=EXCLUDED.email,expires_at=EXCLUDED.expires_at',[hash,email,new Date(expires)]);
}
async function getResetToken(hash) {
  if(!pool)return fallback.resetTokens[hash]||null;
  const {rows}=await pool.query('SELECT email,expires_at AS expires FROM password_reset_tokens WHERE token_hash=$1 AND expires_at>NOW()',[hash]);
  return rows[0]?{email:rows[0].email,expires:new Date(rows[0].expires).getTime()}:null;
}
async function deleteResetToken(hash) {
  if(!pool){delete fallback.resetTokens[hash];saveFallback();return;}
  await pool.query('DELETE FROM password_reset_tokens WHERE token_hash=$1',[hash]);
}
async function deleteResetTokensByEmail(email) {
  if(!pool){for(const [k,v] of Object.entries(fallback.resetTokens))if(v.email===email)delete fallback.resetTokens[k];saveFallback();return;}
  await pool.query('DELETE FROM password_reset_tokens WHERE email=$1',[email]);
}
async function getBalance(email) {
  if(!pool){if(!Object.hasOwn(fallback.wallets,email)){fallback.wallets[email]=0;saveFallback();}return Number(fallback.wallets[email])||0;}
  await pool.query('INSERT INTO demo_wallets(email,balance) VALUES($1,0) ON CONFLICT(email) DO NOTHING',[email]);
  const {rows}=await pool.query('SELECT balance FROM demo_wallets WHERE email=$1',[email]);return Number(rows[0].balance);
}
async function debit(email,amount) {
  if(!pool){const b=await getBalance(email);if(!Number.isFinite(amount)||amount<=0||b+1e-9<amount)return false;fallback.wallets[email]=Math.round((b-amount)*100)/100;saveFallback();return true;}
  await pool.query('INSERT INTO demo_wallets(email,balance) VALUES($1,0) ON CONFLICT(email) DO NOTHING',[email]);
  const r=await pool.query('UPDATE demo_wallets SET balance=balance-$2 WHERE email=$1 AND balance >= $2',[email,amount]);return r.rowCount===1;
}
async function credit(email,amount) {
  if(!Number.isFinite(amount)||amount<=0)throw new Error('Invalid demo credit amount');
  if(!pool){const b=await getBalance(email);fallback.wallets[email]=Math.round((b+amount)*100)/100;saveFallback();return fallback.wallets[email];}
  await pool.query('INSERT INTO demo_wallets(email,balance) VALUES($1,0) ON CONFLICT(email) DO NOTHING',[email]);
  const {rows}=await pool.query('UPDATE demo_wallets SET balance=balance+$2 WHERE email=$1 RETURNING balance',[email,amount]);return Number(rows[0].balance);
}

async function adminOverview() {
  if (!pool) {
    const users = Object.keys(fallback.users);
    const totalBalance = users.reduce((sum, email) => sum + (Number(fallback.wallets[email]) || 0), 0);
    return { users: users.length, totalBalance: Math.round(totalBalance * 100) / 100, adjustments: (fallback.transactions || []).length, storage: 'temporary-json' };
  }
  const [u, w, t] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS count FROM users'),
    pool.query('SELECT COALESCE(SUM(balance),0)::numeric AS total FROM demo_wallets'),
    pool.query('SELECT COUNT(*)::int AS count FROM admin_wallet_transactions')
  ]);
  return { users: u.rows[0].count, totalBalance: Number(w.rows[0].total), adjustments: t.rows[0].count, storage: 'postgres' };
}
async function adminListUsers(search = '') {
  const q = String(search || '').trim().toLowerCase().slice(0, 120);
  if (!pool) {
    return Object.entries(fallback.users)
      .filter(([email]) => !q || email.toLowerCase().includes(q))
      .sort((a,b) => String(b[1].createdAt || '').localeCompare(String(a[1].createdAt || '')))
      .slice(0, 200)
      .map(([email, user]) => ({ email, createdAt: user.createdAt || null, provider: user.provider || 'email', balance: Number(fallback.wallets[email]) || 0 }));
  }
  const { rows } = await pool.query(
    'SELECT u.email, u.created_at AS "createdAt", u.provider, COALESCE(w.balance,0)::numeric AS balance FROM users u LEFT JOIN demo_wallets w ON w.email=u.email WHERE ($1 = \'\' OR LOWER(u.email) LIKE $2) ORDER BY u.created_at DESC LIMIT 200',
    [q, '%' + q + '%']
  );
  return rows.map(r => ({ ...r, balance: Number(r.balance) }));
}
async function adminAdjustBalance(email, action, amount, adminUsername) {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1000000000 || (action !== 'set' && amount <= 0)) throw new Error('Invalid amount');
  if (!pool) {
    if (!fallback.users[email]) return null;
    const oldBalance = Number(fallback.wallets[email]) || 0;
    const newBalance = action === 'add' ? oldBalance + amount : action === 'subtract' ? oldBalance - amount : amount;
    if (newBalance < 0 || !Number.isFinite(newBalance) || newBalance > 999999999999) throw new Error('Insufficient balance or invalid result');
    fallback.wallets[email] = Math.round(newBalance * 100) / 100;
    fallback.transactions ||= [];
    fallback.transactions.unshift({ email, adminUsername, action, amount: Math.round(amount * 100) / 100, oldBalance, newBalance: fallback.wallets[email], createdAt: new Date().toISOString() });
    fallback.transactions = fallback.transactions.slice(0, 2000);
    saveFallback();
    return { email, oldBalance, newBalance: fallback.wallets[email] };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const user = await client.query('SELECT email FROM users WHERE email=$1 FOR UPDATE', [email]);
    if (!user.rowCount) { await client.query('ROLLBACK'); return null; }
    await client.query('INSERT INTO demo_wallets(email,balance) VALUES($1,0) ON CONFLICT(email) DO NOTHING', [email]);
    const current = await client.query('SELECT balance FROM demo_wallets WHERE email=$1 FOR UPDATE', [email]);
    const oldBalance = Number(current.rows[0].balance);
    const newBalance = action === 'add' ? oldBalance + amount : action === 'subtract' ? oldBalance - amount : amount;
    if (newBalance < 0 || !Number.isFinite(newBalance) || newBalance > 999999999999) throw new Error('Insufficient balance or invalid result');
    await client.query('UPDATE demo_wallets SET balance=$2 WHERE email=$1', [email, newBalance.toFixed(2)]);
    await client.query('INSERT INTO admin_wallet_transactions(email,admin_username,action,amount,old_balance,new_balance) VALUES($1,$2,$3,$4,$5,$6)', [email, adminUsername, action, amount.toFixed(2), oldBalance.toFixed(2), newBalance.toFixed(2)]);
    await client.query('COMMIT');
    return { email, oldBalance, newBalance };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
async function adminListTransactions() {
  if (!pool) return (fallback.transactions || []).slice(0, 100);
  const { rows } = await pool.query('SELECT id, email, admin_username AS "adminUsername", action, amount::numeric AS amount, old_balance::numeric AS "oldBalance", new_balance::numeric AS "newBalance", created_at AS "createdAt" FROM admin_wallet_transactions ORDER BY created_at DESC LIMIT 100');
  return rows.map(r => ({ ...r, amount: Number(r.amount), oldBalance: Number(r.oldBalance), newBalance: Number(r.newBalance) }));
}

async function addContact(email,name,message) {
  if(!pool){fallback.contacts.push({email,name,message,at:new Date().toISOString()});saveFallback();return;}
  await pool.query('INSERT INTO contact_messages(email,name,message) VALUES($1,$2,$3)',[email,name,message]);
}
async function cleanup() {
  if(!pool){const n=Date.now();for(const [k,v] of Object.entries(fallback.sessions))if(v.expires<n)delete fallback.sessions[k];for(const [k,v] of Object.entries(fallback.resetTokens))if(v.expires<n)delete fallback.resetTokens[k];saveFallback();return;}
  await pool.query('DELETE FROM sessions WHERE expires_at<NOW()');await pool.query('DELETE FROM password_reset_tokens WHERE expires_at<NOW()');
}

const PLAYER_CURRENCIES = ['USDT','BTC','ETH','USDC','SOL','BNB','TRX','LTC'];
function newWalletAddress(currency) { return 'FUT-' + currency + '-' + crypto.randomBytes(16).toString('hex').toUpperCase(); }
async function ensurePlayerWallets(email) {
  if (!pool) {
    fallback.assetWallets ||= {};
    for (const currency of PLAYER_CURRENCIES) {
      const key = email + ':' + currency;
      if (!fallback.assetWallets[key]) fallback.assetWallets[key] = { email, currency, address: newWalletAddress(currency), balance: 0, createdAt: new Date().toISOString() };
    }
    saveFallback();
    return;
  }
  for (const currency of PLAYER_CURRENCIES) {
    await pool.query('INSERT INTO player_currency_wallets(email,currency,address,balance) VALUES($1,$2,$3,0) ON CONFLICT(email,currency) DO NOTHING', [email,currency,newWalletAddress(currency)]);
  }
}
async function getPlayerWallets(email) {
  await ensurePlayerWallets(email);
  if (!pool) return PLAYER_CURRENCIES.map(currency => { const w=fallback.assetWallets[email+':'+currency]; return { currency, address:w.address, balance:Number(w.balance)||0 }; });
  const {rows}=await pool.query('SELECT currency,address,balance::text AS balance FROM player_currency_wallets WHERE email=$1 ORDER BY array_position($2::text[],currency)',[email,PLAYER_CURRENCIES]);
  return rows.map(w=>({...w,balance:Number(w.balance)}));
}
async function listPlayerTransfers(email) {
  if (!pool) return (fallback.assetTransfers||[]).filter(t=>t.senderEmail===email||t.receiverEmail===email).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,100).map(t=>({...t,direction:t.senderEmail===email?'sent':'received'}));
  const {rows}=await pool.query('SELECT id,sender_email AS "senderEmail",receiver_email AS "receiverEmail",currency,amount::text AS amount,wallet_address AS address,created_at AS "createdAt" FROM player_currency_transfers WHERE sender_email=$1 OR receiver_email=$1 ORDER BY created_at DESC LIMIT 100',[email]);
  return rows.map(t=>({...t,amount:Number(t.amount),direction:t.senderEmail===email?'sent':'received'}));
}
async function transferPlayerCurrency(senderEmail,address,currency,amount) {
  currency=String(currency||'').toUpperCase();
  if (!PLAYER_CURRENCIES.includes(currency) || !Number.isFinite(amount) || amount<=0 || amount>=1e18 || Math.round(amount*1e8)!==amount*1e8) throw new Error('Enter a valid currency and amount (up to 8 decimal places).');
  if (!pool) {
    await ensurePlayerWallets(senderEmail);
    const receiverEntry=Object.values(fallback.assetWallets||{}).find(w=>w.address===address && w.currency===currency);
    if(!receiverEntry) throw new Error('Wallet address not found for this currency.');
    if(receiverEntry.email===senderEmail) throw new Error('You cannot transfer to your own wallet.');
    const sender=fallback.assetWallets[senderEmail+':'+currency];
    if(!sender || Number(sender.balance)+1e-12<amount) throw new Error('Insufficient '+currency+' balance.');
    sender.balance=Number((Number(sender.balance)-amount).toFixed(8));
    receiverEntry.balance=Number((Number(receiverEntry.balance)+amount).toFixed(8));
    const transfer={id:crypto.randomBytes(8).toString('hex'),senderEmail,receiverEmail:receiverEntry.email,currency,amount,address,createdAt:new Date().toISOString()};
    fallback.assetTransfers ||= [];
    fallback.assetTransfers.unshift(transfer);
    fallback.assetTransfers=fallback.assetTransfers.slice(0,5000);
    saveFallback();
    return {ok:true,currency,amount,senderBalance:sender.balance,receiverEmail:receiverEntry.email};
  }
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO player_currency_wallets(email,currency,address,balance) VALUES($1,$2,$3,0) ON CONFLICT(email,currency) DO NOTHING',[senderEmail,currency,newWalletAddress(currency)]);
    const target=await client.query('SELECT email,address FROM player_currency_wallets WHERE address=$1 AND currency=$2',[String(address||''),currency]);
    if(!target.rowCount) throw new Error('Wallet address not found for this currency.');
    const receiverEmail=target.rows[0].email;
    if(receiverEmail===senderEmail) throw new Error('You cannot transfer to your own wallet.');
    await client.query('INSERT INTO player_currency_wallets(email,currency,address,balance) VALUES($1,$2,$3,0) ON CONFLICT(email,currency) DO NOTHING',[receiverEmail,currency,newWalletAddress(currency)]);
    const emails=[senderEmail,receiverEmail].sort();
    const locked=await client.query('SELECT email,balance FROM player_currency_wallets WHERE currency=$1 AND email=ANY($2::text[]) ORDER BY email FOR UPDATE',[currency,emails]);
    const sender=locked.rows.find(r=>r.email===senderEmail);
    if(!sender || Number(sender.balance)<amount) throw new Error('Insufficient '+currency+' balance.');
    await client.query('UPDATE player_currency_wallets SET balance=balance-$3 WHERE email=$1 AND currency=$2',[senderEmail,currency,amount.toFixed(8)]);
    const credited=await client.query('UPDATE player_currency_wallets SET balance=balance+$3 WHERE email=$1 AND currency=$2 RETURNING balance::text AS balance',[receiverEmail,currency,amount.toFixed(8)]);
    await client.query('INSERT INTO player_currency_transfers(sender_email,receiver_email,currency,amount,wallet_address) VALUES($1,$2,$3,$4,$5)',[senderEmail,receiverEmail,currency,amount.toFixed(8),address]);
    await client.query('COMMIT');
    const remaining=await client.query('SELECT balance::text AS balance FROM player_currency_wallets WHERE email=$1 AND currency=$2',[senderEmail,currency]);
    return {ok:true,currency,amount,senderBalance:Number(remaining.rows[0].balance),receiverEmail};
  } catch(error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}

module.exports={getPlayerWallets,listPlayerTransfers,transferPlayerCurrency,init,getUser,createUser,updateProfile,updatePassword,createSession,getSession,deleteSession,deleteSessionsByEmail,createResetToken,getResetToken,deleteResetToken,deleteResetTokensByEmail,getBalance,debit,credit,adminOverview,adminListUsers,adminAdjustBalance,adminListTransactions,addContact,cleanup};
