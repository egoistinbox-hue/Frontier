import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Serve the self-contained game, not Vite's development client or asset graph. */
export function createGameServer(html, { embeddedPreview = false } = {}) {
  if (html.includes('/@vite/client') || /<script\b[^>]*\bsrc\s*=/i.test(html)) {
    throw new Error('The preview requires a self-contained build. Run npm run build:html first.');
  }
  const hashes = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)]
    .map(([, script]) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`);
  if (!hashes.length) throw new Error('The game build contains no inline script. Run npm run build:html.');
  const policy = [
    "default-src 'none'",
    `script-src ${hashes.join(' ')}`,
    "style-src 'unsafe-inline'", // Renderer sizing and inspection controls use inline styles.
    'img-src data: blob:', // All textures and the favicon are generated locally.
    "connect-src 'none'", // The scene requires neither fetch nor WebSockets.
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
  ].join('; ');
  const body = Buffer.from(html);
  const compressed = gzipSync(body);
  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed'); return;
    }
    let pathname;
    try { pathname = new URL(req.url, 'http://preview.invalid').pathname; }
    catch { res.writeHead(400); res.end(); return; }
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ status: 'ok', app: 'radicle-surface-growth', mode: 'production' })); return;
    }
    if (!['/', '/index.html', '/radicle.html'].includes(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(req.method === 'HEAD' ? undefined : 'Not found'); return;
    }
    // No frame-ancestors / X-Frame-Options restriction: Arena embeds this preview.
    // The hosting preview can inject its own frame/inspection bridge. Enforcing
    // hashes for our document would block that host-owned script. Report-only
    // is explicit opt-in for that environment; ordinary production stays strict.
    res.setHeader(embeddedPreview ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', policy);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding');
    const gzip = /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(req.headers['accept-encoding'] || '');
    const payload = gzip ? compressed : body;
    if (gzip) res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Length', payload.length);
    res.writeHead(200); res.end(req.method === 'HEAD' ? undefined : payload);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 5173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be between 1 and 65535.');
  let html;
  try { html = await readFile(new URL('../deliverables/radicle.html', import.meta.url), 'utf8'); }
  catch { throw new Error('Game build not found. Run npm run build:html, then npm start.'); }
  const embeddedPreview = process.env.RADICLE_EMBED_PREVIEW === '1';
  const server = createGameServer(html, { embeddedPreview });
  server.listen(port, '0.0.0.0', () => console.log(`Radicle Surface Growth · production preview · http://0.0.0.0:${port}\nSelf-contained build. No development WebSocket or asset-server dependency. ${embeddedPreview ? 'Embedded-preview compatibility enabled.' : 'Strict production CSP enabled.'}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
}
