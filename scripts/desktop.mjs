// Starts the Vite dev server and then opens the Electron desktop window.
import { spawn } from 'node:child_process';
import process from 'node:process';

const url = 'http://127.0.0.1:3000';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const vite = spawn(npx, ['vite', '--host', '127.0.0.1', '--port', '3000'], {
  stdio: 'inherit',
  env: process.env,
});

async function waitForServer(target, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(target);
      if (res.ok) return true;
    } catch {
      // server is not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const ready = await waitForServer(url);
if (!ready) {
  console.error('Vite dev server did not start in time.');
  vite.kill();
  process.exit(1);
}

const electronPath = (await import('electron')).default;
const desktop = spawn(electronPath, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
});

desktop.on('close', (code) => {
  vite.kill();
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  desktop.kill();
  vite.kill();
  process.exit(0);
});
