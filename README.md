# Future Arcade

Future is a SvelteKit arcade interface with a Node.js demo-game API.

## Stack
- SvelteKit + Svelte 5 + Vite
- Node.js API for accounts, sessions, Crash and Keno
- Fictional demo credits only; no deposits, withdrawals, or cash value

## Run locally
```bash
npm install
npm run dev
```

## Render
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Render reads the root `render.yaml`.

## Game artwork
Upload your images to `public/images/`:
- `crash.png` — Crash card artwork
- `keno.png` — Keno card artwork

The lobby uses those paths automatically. If an image is not present, a built-in artwork fallback is shown.

## Notes
The SvelteKit frontend runs on Render's `PORT`. The existing Node API runs internally on port 3101 and is proxied through `/api/*`.


## Optional authentication providers

The email/password account flow works without third-party credentials. Optional sign-in and password recovery can be enabled with Render environment variables:

- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: enable Google OAuth. In Google Cloud, add the exact redirect URI `https://YOUR-RENDER-DOMAIN/api/auth/google/callback` to the OAuth client.
- `RESEND_API_KEY` and `EMAIL_FROM`: enable password-reset emails through Resend. `EMAIL_FROM` must be a sender/domain verified in Resend.

Google sign-in accepts verified Google email addresses. Password-reset links expire after 30 minutes and can be used once. If these variables are absent, the corresponding controls are hidden or disabled. All balances remain fictional demo credits with no cash value.

## PostgreSQL database

Future now supports PostgreSQL for persistent accounts, login sessions, password-reset tokens, demo balances, and contact messages.

1. Create a PostgreSQL database with a provider such as Neon.
2. Copy its PostgreSQL connection string.
3. In Render, open the `future-site` service → **Environment** and add:
   - `DATABASE_URL` = your PostgreSQL connection string
4. Save the environment variable and redeploy.

On startup, Future creates its tables automatically. Existing `data/users.json` accounts and `data/demo-wallets.json` demo balances are imported into PostgreSQL without overwriting rows already in the database. Session cookies are stored as SHA-256 hashes, and password hashes remain protected with scrypt.

If `DATABASE_URL` is not configured, the app falls back to local JSON files for development only. Render's temporary filesystem is not durable, so configure PostgreSQL before relying on account persistence in production. Do not put the connection string in GitHub or frontend code; keep it only in Render environment variables.
