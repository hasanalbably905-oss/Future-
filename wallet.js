'use strict';
// Demo-credit adapter. Replace this module later to connect your own balance system.
// These credits are fictional and have no cash value.
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, 'data', 'demo-wallets.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
let wallets = {};
try { wallets = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { wallets = {}; }
function save() {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(wallets, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function getBalance(user) {
  if (!Object.hasOwn(wallets, user)) { wallets[user] = 1000; save(); }
  return Number(wallets[user]) || 0;
}
function debit(user, amount) {
  const balance = getBalance(user);
  if (!Number.isFinite(amount) || amount <= 0 || balance + 1e-9 < amount) return false;
  wallets[user] = Math.round((balance - amount) * 100) / 100;
  save();
  return true;
}
function credit(user, amount) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Invalid demo credit amount');
  wallets[user] = Math.round((getBalance(user) + amount) * 100) / 100;
  save();
  return wallets[user];
}
module.exports = { getBalance, debit, credit };
