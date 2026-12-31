/*
============================================================================================================================================
🧩 LaunchVault.mjs — Local Zero-Dependency HTTP Static Host for Frontier Pixel Coin & Card Vault
============================================================================================================================================
*/

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '4180', 10);
const HOST = '0.0.0.0';

const MIME_MAP = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) =>
{
    const reqUrl = (req.url || '/').split('?')[0];
    const relPath = reqUrl === '/' ? 'index.html' : reqUrl.replace(/^\/+/, '');
    const safePath = path.normalize(path.join(ROOT_DIR, relPath));

    if (!safePath.startsWith(ROOT_DIR))
    {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    fs.stat(safePath, (err, stat) =>
    {
        if (err || !stat.isFile())
        {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(`Not Found: ${relPath}`);
            return;
        }

        const ext = path.extname(safePath).toLowerCase();
        const mime = MIME_MAP[ext] || 'application/octet-stream';
        res.writeHead(200, {
            'Content-Type': mime,
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'Pragma': 'no-cache',
            'Expires': '0'
        });
        fs.createReadStream(safePath).pipe(res);
    });
});

server.listen(PORT, HOST, () =>
{
    console.log(`Pixel Coin & Card Vault listening on http://${HOST}:${PORT}`);
});
