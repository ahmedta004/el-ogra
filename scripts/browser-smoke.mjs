import { createServer } from 'vite';

const port = 5179;
const baseUrl = `http://127.0.0.1:${port}/`;

async function main() {
  const server = await createServer({
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
    },
    // Shell/module HTTP smoke does not run a browser, so no dependency scan is needed.
    optimizeDeps: { noDiscovery: true, include: [] },
    logLevel: 'silent',
  });

  try {
    await server.listen();
    const response = await fetch(baseUrl, { headers: { connection: 'close' } });
    if (!response.ok) {
      throw new Error(`Vite returned HTTP ${response.status}.`);
    }

    const html = await response.text();
    if (!html.includes('<html lang="ar" dir="rtl">')) {
      throw new Error('Arabic RTL shell missing.');
    }
    if (!html.includes('<title>الأجرة')) {
      throw new Error('Game title missing.');
    }

    const assetMatch = html.match(/<script type="module" src="(\/src\/[^"]+)"/);
    if (!assetMatch) {
      throw new Error('App module asset missing.');
    }

    const asset = await fetch(new URL(assetMatch[1], baseUrl), {
      headers: { connection: 'close' },
    });
    if (!asset.ok) {
      throw new Error(`App module returned HTTP ${asset.status}.`);
    }
    await asset.text();

    console.log('browser-smoke: shell, RTL metadata, title, and app module passed');
  } finally {
    server.httpServer?.closeAllConnections?.();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
