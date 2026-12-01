'use strict';

// Serves only the published artifact. No request is forwarded to Netlify or email.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../cct-website/site');
const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const reference = option('--reference', '');
if (reference && !/^[a-f0-9]{7,40}$/i.test(reference)) throw new Error('Use a commit SHA for the approved reference.');
const privatePreview = args.includes('--secure-preview');
const password = process.env.CCT_PREVIEW_PASSWORD;
if (privatePreview && (!password || password.length < 16)) throw new Error('Set a preview password of at least 16 characters.');
const port = Number(option('--port', privatePreview ? 4178 : 4176));
const host = option('--host', privatePreview ? '127.0.0.1' : '127.0.0.2');
const deadline = Date.now() + 8 * 60 * 60 * 1000;
const sessions = new Map();
let failures = 0;
let failureWindow = Date.now();
const cache = new Map();
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
function read(relative) {
  if (!reference) return fs.readFileSync(path.join(root, relative));
  if (!cache.has(relative)) cache.set(relative, execFileSync('git', ['show', `${reference}:cct-website/site/${relative}`], { cwd: path.resolve(__dirname, '..'), maxBuffer: 30 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }));
  return cache.get(relative);
}
const security = Object.fromEntries(read('_headers').toString().split(/\r?\n/).flatMap(line => {
  const match = line.match(/^\s+([^:]+):\s*(.*)$/);
  return match ? [[match[1], match[2]]] : [];
}));
function finish(res, status, content, extra = {}) {
  res.writeHead(status, { ...security, 'X-Robots-Tag': 'noindex, nofollow, noarchive', 'Cache-Control': 'no-store', ...extra });
  res.end(content);
}
async function body(req) {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 16384) throw new Error('Request too large');
  }
  return data;
}
const escape = value => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://preview.invalid');
    if (url.pathname === '/robots.txt') return finish(res, 200, 'User-agent: *\nDisallow: /\n', { 'Content-Type': types['.txt'] });
    if (privatePreview) {
      if (Date.now() > deadline) return finish(res, 410, 'This preview has expired.');
      if (url.pathname === '/_preview/login.css') return finish(res, 200, 'html{font:16px/1.5 system-ui,sans-serif}body{margin:24px;max-width:40rem}h1,p{overflow-wrap:anywhere}label{display:grid;gap:8px}input,button{box-sizing:border-box;max-width:100%;font:inherit;padding:12px}button{margin-top:16px}', { 'Content-Type': types['.css'] });
      if (url.pathname === '/_preview/login') {
        if (req.method === 'POST') {
          if (Date.now() - failureWindow > 600000) { failures = 0; failureWindow = Date.now(); }
          if (failures >= 12) return finish(res, 429, 'Too many attempts. Try again in ten minutes.');
          const data = new URLSearchParams(await body(req));
          const digest = value => crypto.createHash('sha256').update(value).digest();
          if (!crypto.timingSafeEqual(digest(data.get('password') || ''), digest(password))) { failures++; return finish(res, 401, 'Incorrect preview password. Go back and try again.'); }
          const token = crypto.randomBytes(32).toString('hex');
          sessions.set(token, Date.now() + 8 * 60 * 60 * 1000);
          const next = data.get('next') || '/';
          return finish(res, 303, '', { Location: next.startsWith('/') && !next.startsWith('//') ? next : '/', 'Set-Cookie': `cct_preview=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800` });
        }
        const next = escape(url.searchParams.get('next') || '/');
        return finish(res, 200, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/_preview/login.css"><title>Private CCT hotfix preview</title><h1>Private CCT hotfix preview</h1><p>Forms simulate success here. No real inquiries are sent or stored. Use fictional project details.</p><form method="post" action="/_preview/login"><label>Preview password <input name="password" type="password" required autocomplete="current-password"></label><input type="hidden" name="next" value="${next}"><button>Open preview</button></form></html>`, { 'Content-Type': types['.html'] });
      }
      const token = (req.headers.cookie || '').split(';').map(item => item.trim()).find(item => item.startsWith('cct_preview='))?.slice(12);
      if (!token || (sessions.get(token) || 0) < Date.now()) return finish(res, 303, '', { Location: '/_preview/login?next=' + encodeURIComponent(url.pathname + url.search) });
    }
    if (req.method === 'POST') {
      await body(req); // Discard; never store, log, proxy or send form data.
      return finish(res, privatePreview ? 200 : 503, JSON.stringify({ preview: true, accepted: privatePreview }), { 'Content-Type': 'application/json' });
    }
    if (!['GET', 'HEAD'].includes(req.method)) return finish(res, 405, 'Method not allowed');
    let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (relative.split(/[\\/]/).some(part => part === '..' || part.startsWith('.'))) return finish(res, 404, 'Not found');
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    let bytes;
    try { bytes = read(relative); } catch { return finish(res, 404, read('404.html'), { 'Content-Type': types['.html'] }); }
    const headers = { 'Content-Type': types[path.extname(relative)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (range) {
      const start = Number(range[1]), end = Math.min(Number(range[2] || bytes.length - 1), bytes.length - 1);
      if (start > end || start >= bytes.length) return finish(res, 416, '', { 'Content-Range': `bytes */${bytes.length}` });
      headers['Content-Range'] = `bytes ${start}-${end}/${bytes.length}`;
      return finish(res, 206, req.method === 'HEAD' ? '' : bytes.subarray(start, end + 1), headers);
    }
    finish(res, 200, req.method === 'HEAD' ? '' : bytes, headers);
  } catch { finish(res, 400, 'Invalid preview request'); }
}).listen(port, host, () => console.log(`CCT ${privatePreview ? 'password-protected preview' : reference ? 'approved reference' : 'test artifact'}: http://${host}:${port}`));
