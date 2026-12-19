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
