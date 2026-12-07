// Tiny static server for tests: serves src/ on http://127.0.0.1:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';

const root = 'src';
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
  if (path.startsWith('..')) { res.writeHead(400).end(); return; }
  try {
    const body = await readFile(join(root, path === '' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': path.endsWith('.html') || !path.includes('.') ? 'text/html; charset=utf-8' : 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(4173, '127.0.0.1', () => console.log('serving src/ on http://127.0.0.1:4173'));
