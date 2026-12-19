import { spawn } from 'node:child_process';

const api = spawn(process.execPath, ['server.cjs'], {
  stdio: 'inherit',
  env: { ...process.env, API_PORT: '3101' }
});
api.on('error', (error) => console.error('API server failed:', error));

const stop = () => api.kill('SIGTERM');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// Wait until the internal API is accepting requests before opening the web server.
let ready = false;
for (let attempt = 0; attempt < 40; attempt += 1) {
  try {
    await fetch('http://127.0.0.1:3101/api/me');
    ready = true;
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
if (!ready) {
  api.kill('SIGTERM');
  throw new Error('Future API did not start on port 3101');
}

await import('./build/index.js');
