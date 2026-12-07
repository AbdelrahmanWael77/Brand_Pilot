/* npm run dev: the API (Express, :3000, restarts on change) and the React app (Vite, :5173) together.
   Ctrl+C stops both. Old page: http://localhost:3000/ · React app: http://localhost:5173/app/ */
import { spawn } from 'node:child_process';

const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
const kids = [
  run(process.execPath, ['--watch', 'server/index.js']),
  run('npx', ['vite', '--config', 'web/vite.config.ts']),
];
const stop = () => { kids.forEach((k) => k.kill()); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
kids.forEach((k) => k.on('exit', (code) => { if (code) stop(); }));
