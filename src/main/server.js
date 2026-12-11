// Small built-in web server for the phone remote, the stage display (tablets/phones)
// and the livestream lower-thirds page (OBS / vMix browser source).
// Read-only pages are open; anything that changes the show needs the PIN.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const WEB_DIR = path.join(__dirname, '..', 'web');
const SHARED = { '/lib/render.mjs': path.join(__dirname, '..', 'renderer', 'lib', 'render.mjs') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  // Prefer typical home/church Wi-Fi ranges.
  out.sort((a, b) => (/^192\.168\./.test(b) ? 1 : 0) - (/^192\.168\./.test(a) ? 1 : 0));
  return out;
}

function createServer({ getState, onCommand, onSearch, getSettings }) {
  let server = null;
  let boundHost = null;
  let port = null;
  const clients = new Set();
  const pendingSearch = new Map();

  function send(res, code, body, type = 'application/json; charset=utf-8') {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  }

  function pinOk(url) {
    const s = getSettings();
    return s.remoteEnabled && String(url.searchParams.get('pin') || '') === String(s.remotePin);
  }

  function readBody(req) {
    return new Promise((resolve) => {
      let data = '';
      req.on('data', (c) => { data += c; if (data.length > 1e5) req.destroy(); });
      req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); } });
    });
  }

  async function handler(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    // Only this computer may use the server unless phone/tablet access is switched on.
    const remoteAddr = req.socket.remoteAddress || '';
    const local = /^(::1|127\.|::ffff:127\.)/.test(remoteAddr);
    if (!local && !getSettings().remoteEnabled) return send(res, 403, { error: 'Phone and tablet access is switched off in Logos.' });

    if (p === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
      res.write('retry: 2000\n\n');
      res.write(`data: ${JSON.stringify(getState())}\n\n`);
      clients.add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 20000);
      req.on('close', () => { clients.delete(res); clearInterval(ping); });
      return;
    }
    if (p === '/api/check') return send(res, pinOk(url) ? 200 : 401, { ok: pinOk(url) });
    if (p === '/api/command' && req.method === 'POST') {
      if (!pinOk(url)) return send(res, 401, { error: 'Wrong PIN' });
      onCommand(await readBody(req));
      return send(res, 200, { ok: true });
    }
    if (p === '/api/search') {
      if (!pinOk(url)) return send(res, 401, { error: 'Wrong PIN' });
      const id = crypto.randomBytes(6).toString('hex');
      const results = await new Promise((resolve) => {
        pendingSearch.set(id, resolve);
        onSearch(id, url.searchParams.get('q') || '');
        setTimeout(() => { if (pendingSearch.has(id)) { pendingSearch.delete(id); resolve([]); } }, 4000);
      });
      return send(res, 200, { results });
    }
    // Static pages
    const page = { '/': 'remote.html', '/remote': 'remote.html', '/stage': 'stage.html', '/stream': 'stream.html' }[p];
    let file = page ? path.join(WEB_DIR, page) : SHARED[p] || path.join(WEB_DIR, path.normalize(p).replace(/^([/\\])+/, ''));
    if (!file.startsWith(WEB_DIR) && !Object.values(SHARED).includes(file)) return send(res, 404, 'Not found', 'text/plain');
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'Not found', 'text/plain');
      send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
    });
  }

  function broadcast(state) {
    const msg = `data: ${JSON.stringify(state)}\n\n`;
    for (const c of clients) c.write(msg);
  }

  function resolveSearch(id, results) {
    const r = pendingSearch.get(id);
    if (r) { pendingSearch.delete(id); r(results); }
  }

  function start() {
    const s = getSettings();
    const host = s.remoteEnabled ? '0.0.0.0' : '127.0.0.1';
    const wanted = s.remotePort || 4316;
    if (server && boundHost === host && port === wanted) return Promise.resolve(port);
    return stop().then(() => new Promise((resolve) => {
      const srv = http.createServer((req, res) => handler(req, res).catch((e) => send(res, 500, { error: e.message })));
      const tryPort = (pnum, attempts) => {
        srv.once('error', (e) => {
          if (attempts > 0 && e.code === 'EADDRINUSE') tryPort(pnum + 1, attempts - 1);
          else { console.warn('server failed', e.message); resolve(null); }
        });
        srv.listen(pnum, host, () => { server = srv; boundHost = host; port = pnum; resolve(pnum); });
      };
      tryPort(wanted, 10);
    }));
  }

  function stop() {
    return new Promise((resolve) => {
      for (const c of clients) c.end();
      clients.clear();
      if (!server) return resolve();
      server.close(() => resolve());
      server = null;
    });
  }

  return {
    start, stop, broadcast, resolveSearch,
    info: () => ({ port, host: boundHost, addresses: lanAddresses(), clients: clients.size })
  };
}

module.exports = { createServer, lanAddresses };
