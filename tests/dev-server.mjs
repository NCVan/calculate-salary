// npm run dev: mở web ở http://localhost:5173 với Google Sheet giả lập tại /exec (dữ liệu mất khi tắt).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBackend } from './fake-sheet.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const backend = loadBackend();
backend.setup();
backend.props.KEY = 'test';
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/exec') {
    let body = ''; for await (const c of req) body += c;
    res.setHeader('Access-Control-Allow-Origin', '*'); // như Apps Script thật
    return res.end(backend.postRaw(body));
  }
  const file = path.join(root, url.pathname === '/' ? 'index.html' : path.normalize(decodeURIComponent(url.pathname)));
  try {
    if (!file.startsWith(root)) throw 0;
    const data = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': (types[path.extname(file)] ?? 'text/plain') + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(5173, '127.0.0.1', () => console.log('http://localhost:5173 (mã kết nối: test, đường dẫn: http://localhost:5173/exec)'));
