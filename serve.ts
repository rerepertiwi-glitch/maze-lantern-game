// Tiny static server for playing Lantern Keeper locally (Node 22 stdlib).
// Usage: node serve.ts [port]  — then open the printed address + /game/.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.argv[2] || 8080);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};

createServer(async (req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const wanted = urlPath === '/' ? '/game/index.html' : urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath;
  const rel = normalize(wanted).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, rel));
    res.writeHead(200, { 'content-type': types[extname(rel)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found — try /game/');
  }
}).listen(port, () => {
  console.log(`Lantern Keeper is lit at http://localhost:${port}/game/`);
});
