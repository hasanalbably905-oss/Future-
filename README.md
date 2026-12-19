# Future — Node.js web application

## Deploy on Render

This repository includes a Render Blueprint in `render.yaml`.

1. Sign in to Render and choose **New → Blueprint**.
2. Connect the GitHub repository `hasanalbably905-oss/Future-`.
3. Select the `main` branch and apply the Blueprint.
4. Render builds with `npm install` and starts with `npm start`.
5. Open the public `.onrender.com` URL shown by Render.

The app listens on `0.0.0.0` and uses Render's `PORT`. Secure cookies are enabled automatically when `NODE_ENV=production`.

## Run locally

Requires Node.js 18 or newer:

```bash
npm start
```

Then open http://localhost:3000. No third-party packages are required.

## Features

- `/` serves the signed-in page only to users with a valid session; otherwise it serves the login page.
- Passwords are stored using scrypt with a unique salt.
- Sessions use HttpOnly, SameSite=Lax cookies and expire after seven days.
- Login and registration attempts are rate-limited per client address.
- `GET /health` is a health-check endpoint.
- Contact messages are stored in `data/messages.jsonl`; accounts are stored in `data/users.json`.

## Environment variables

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP port (provided by Render) | `3000` |
| `HOST` | Bind address | `0.0.0.0` |
| `ALLOW_REGISTRATION` | Set to `0` to disable new accounts | enabled |
| `COOKIE_SECURE` | Set to `1` to force Secure cookies | enabled in production |
| `TRUST_PROXY` | Trust the first X-Forwarded-For address | disabled |

## Important storage limitation

The current app stores accounts and contact messages in local JSON files and keeps sessions in memory. Render's free web services use an ephemeral filesystem: local file changes can be lost on redeploy, restart, or instance replacement, and sessions are cleared when the process restarts.

**Do not use this deployment for important or real user accounts until persistent storage or a database is added.** A persistent database is recommended before public production use. HTTPS is provided by Render for the public service URL.
