import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db/db';
import { migrate } from './db/migrate';
import { createApp, requireAdminCredentials } from './app';

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
const DIST = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const TICK_MS = Number(process.env.BOT_TICK_MS ?? 5000);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

async function main(): Promise<void> {
  // Ohne Admin-Zugang aus der Umgebung startet der Server nicht.
  requireAdminCredentials();
  const db = await openDb();
  const freshly = await migrate(db);
  const app = createApp({ db });
  await app.ensureSeed();

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      await app.handle(req, res);
      return;
    }
    // Gebaute App ausliefern, wenn dist/ existiert (npm run build && npm start).
    if (!existsSync(DIST)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Kein dist/-Build gefunden. Nutze npm run dev oder baue zuerst mit npm run build.');
      return;
    }
    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    const file = join(DIST, rel === '' ? 'index.html' : rel);
    if (!file.startsWith(DIST) || !existsSync(file) || rel.split(/[/\\]/).some((part) => part.startsWith('.'))) {
      const html = await readFile(join(DIST, 'index.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  });

  const timer = setInterval(() => {
    app.tick().catch((error) => console.error('Bot-Tick fehlgeschlagen:', error instanceof Error ? error.message : error));
  }, TICK_MS);
  timer.unref?.();

  server.listen(PORT, HOST, () => {
    console.log(`Ladenreich-Server läuft auf http://localhost:${PORT} (Datenbank: ${db.dialect}${freshly.length ? `, ${freshly.length} Migration(en) neu` : ''}).`);
  });

  const shutdown = async () => {
    clearInterval(timer);
    server.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Start fehlgeschlagen:', error);
  process.exit(1);
});
