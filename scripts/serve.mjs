import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const types = { '.html':'text/html', '.css':'text/css', '.mjs':'text/javascript', '.js':'text/javascript', '.json':'application/json', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png', '.xml':'application/xml', '.txt':'text/plain' };
const server = createServer(async (request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { response.writeHead(400).end(); return; }
  if (pathname.includes('\\') || pathname.split('/').includes('..')) { response.writeHead(400).end(); return; }
  let name = pathname === '/' ? '/index.html' : pathname;
  if (!extname(name)) name += '.html';
  const target = resolve(root, '.' + name);
  if (!target.startsWith(root)) { response.writeHead(403).end(); return; }
  try {
    const body = await readFile(target);
    response.writeHead(200, { 'Content-Type': `${types[extname(name)] ?? 'application/octet-stream'}; charset=utf-8` }).end(body);
  } catch {
    const body = await readFile(resolve(root, '404.html'));
    response.writeHead(404, { 'Content-Type':'text/html; charset=utf-8' }).end(body);
  }
});
server.listen(8788, () => console.log('MinuteRush: http://localhost:8788/'));
