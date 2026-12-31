import { spawn } from 'node:child_process';

const baseUrl = 'http://127.0.0.1:5173/';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout?.resume();
server.stderr?.resume();

const waitForServer = async () => {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return response.text();
    } catch {
      // Vite is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('Vite did not start within the smoke-test window.');
};

try {
  const html = await waitForServer();
  if (!html.includes('<html lang="ar" dir="rtl">')) throw new Error('Arabic RTL shell missing.');
  if (!html.includes('<title>الأجرة')) throw new Error('Game title missing.');
  const assetMatch = html.match(/<script type="module" src="(\/src\/[^\"]+)"/);
  if (!assetMatch) throw new Error('App module asset missing.');
  const asset = await fetch(new URL(assetMatch[1], baseUrl));
  if (!asset.ok) throw new Error(`App module returned HTTP ${asset.status}.`);
  console.log('browser-smoke: shell, RTL metadata, title, and app module passed');
} finally {
  server.kill('SIGTERM');
}

process.exit(0);
