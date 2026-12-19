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
