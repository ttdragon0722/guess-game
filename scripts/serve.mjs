// 本機預覽用的靜態伺服器:npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 8080;
const PUBLIC = new Set(['index.html', 'sw.js', 'manifest.webmanifest', 'css', 'js', 'data', 'fonts', 'icons', 'vendor', 'dont']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.woff2': 'font/woff2',
};

function resolvePath(url) {
  const path = decodeURIComponent(new URL(url, 'http://localhost').pathname).slice(1).replace(/(^|\/)$/, '$1index.html');
  const file = normalize(join(ROOT, path));
  const isPublic = file.startsWith(ROOT) && PUBLIC.has(file.slice(ROOT.length).split(sep)[0]);
  return isPublic ? file : null;
}

createServer(async (request, response) => {
  try {
    const file = resolvePath(request.url);
    if (!file) throw new Error('not public');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(PORT, () => {
  const addresses = Object.values(networkInterfaces()).flat()
    .filter(({ family, internal }) => family === 'IPv4' && !internal).map(({ address }) => address);
  console.log(['localhost', ...addresses].map((host) => `http://${host}:${PORT}`).join('\n'));
});
