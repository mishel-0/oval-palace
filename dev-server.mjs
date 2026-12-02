import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function cleanPath(url) {
  const pathname = decodeURIComponent(new URL(url, `http://localhost:${port}`).pathname);
  const requested = pathname === '/' ? '/index.html' : pathname;
  const candidates = [requested];
  if (!extname(requested)) {
    candidates.push(`${requested}.html`, `${requested}/index.html`);
  }
  for (const candidate of candidates) {
    const absolute = normalize(join(root, candidate));
    if (absolute.startsWith(root) && existsSync(absolute) && statSync(absolute).isFile()) return absolute;
  }
  return null;
}

createServer((request, response) => {
  try {
    const file = cleanPath(request.url || '/');
    if (!file) {
      const fallback = join(root, '404.html');
      response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      createReadStream(fallback).pipe(response);
      return;
    }
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Local preview server error');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Oval Palace local preview: http://127.0.0.1:${port}`);
  console.log('Clean routes enabled: /about, /resort-overview, /blog/...');
});
