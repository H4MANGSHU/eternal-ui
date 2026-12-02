'use strict';
// Tiny streaming reverse proxy (no dependency). The browser only ever talks to this site; /api, /auth and /media/* are
// forwarded to the backend, so session + CSRF cookies are first-party on this origin and Location redirects stay relative.
const http = require('http');
const https = require('https');

// PERF: reuse sockets to the backend. Without a keep-alive agent every /api click can pay a fresh TCP (+TLS) handshake.
const httpAgent = new http.Agent({ keepAlive: true, keepAliveMsecs: 15000, maxSockets: 256, maxFreeSockets: 64 });
const httpsAgent = new https.Agent({ keepAlive: true, keepAliveMsecs: 15000, maxSockets: 256, maxFreeSockets: 64 });

const HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'];

module.exports = function makeProxy(target) {
  const u = new URL(target);
  const lib = u.protocol === 'https:' ? https : http;
  return function proxy(req, res) {
    const headers = { ...req.headers };
    HOP.forEach((h) => delete headers[h]);
    headers.host = u.host;
    headers['accept-encoding'] = 'identity'; // this app compresses for the browser
    // FIX: forward the real visitor IP (req.ip honours this app's own trust-proxy setting). Appending the raw socket address made the backend see the
    // load balancer's IP for every visitor, so its per-IP rate limits (incl. the 10-tries admin-login limiter) were shared by ALL users.
    headers['x-forwarded-for'] = req.ip || req.socket.remoteAddress || '';
    headers['x-forwarded-proto'] = req.protocol;      // lets the backend mark cookies Secure behind TLS termination
    headers['x-forwarded-host'] = req.headers.host || '';
    const up = lib.request({ protocol: u.protocol, hostname: u.hostname, port: u.port || (u.protocol === 'https:' ? 443 : 80),
      method: req.method, path: req.originalUrl, headers, timeout: 30000, agent: u.protocol === 'https:' ? httpsAgent : httpAgent }, (r) => {
      const h = { ...r.headers }; HOP.forEach((k) => delete h[k]);
      res.writeHead(r.statusCode, h);
      r.pipe(res);
    });
    up.on('timeout', () => up.destroy(new Error('upstream timeout')));
    up.on('error', (e) => {
      console.error('[proxy]', req.method, req.originalUrl, e.message);
      if (!res.headersSent) res.status(502).json({ error: 'Backend unavailable' }); else res.destroy();
    });
    req.pipe(up);
  };
};
