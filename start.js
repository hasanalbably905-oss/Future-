import { spawn } from 'node:child_process';

const api = spawn(process.execPath, ['server.cjs'], {
  stdio: 'inherit',
  env: { ...process.env, API_PORT: '3101' }
});
api.on('error', (error) => console.error('API server failed:', error));
const stop = () => api.kill('SIGTERM');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await import('./build/index.js');
