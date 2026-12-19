# Future Casino — Demo games

## Run locally

Requires Node.js 18 or newer. No external npm packages are required.

```bash
npm start
```

Open `http://127.0.0.1:3000`. Create an account, then successful login takes the user to the casino lobby.

## Included

- Email/password registration and login using the existing scrypt password hashing and HttpOnly session cookie.
- Protected casino lobby.
- Crash: server-controlled crash point, bet debit, and server-validated cash out.
- Keno: select 1–10 numbers from 1–40, server-side draw, hit calculation, and payout table.
- Mobile-responsive dark casino UI.

## Demo balance adapter (replace later)

The balance system is intentionally isolated in `wallet.js`. It exports:

- `getBalance(user)`
- `debit(user, amount)`
- `credit(user, amount)`

Game routes call this adapter instead of manipulating wallet storage directly. To connect your own balance command/system later, replace the implementation in `wallet.js` while keeping these three function names and behavior. Demo balances are initialized to `$1,000.00` and stored in `data/demo-wallets.json`. User account records remain in `data/users.json`.

## Important

This build is demo-credit-only. Credits have no cash value and there are no real-money deposits, withdrawals, or cashouts. The demo wallet file is local JSON storage; on hosts with ephemeral filesystems it can reset on redeploy/restart unless a persistent disk is configured.

## Hosting

For Render, set Root Directory to `future-site` if deploying from a repository where this folder is nested. Build Command: `npm install` (or leave empty); Start Command: `npm start`. The server listens on `0.0.0.0` and uses the platform-provided `PORT`. Enable HTTPS and set `COOKIE_SECURE=1` in production.

Environment variables: `PORT`, `HOST`, `ALLOW_REGISTRATION` (`0` disables new registrations), `COOKIE_SECURE` (`1` behind HTTPS), and `TRUST_PROXY` (`1` only when correctly behind a trusted proxy).
