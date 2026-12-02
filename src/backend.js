'use strict';
// Server-side calls to the backend's JSON page-data endpoints via persistent keep-alive connections (<2ms on localhost).
const http = require('http');
const https = require('https');
const cfg = require('./config');

const ANON_CTX = { user: null, cartCount: 0, csrf: '', cfg: { devLogin: false, googleConfigured: false, paymentMode: 'stripe', isProd: cfg.isProd, stripe: false, stripeTest: false, redirectUri: '', redirectUris: {} } };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const backendUrl = new URL(cfg.backendUrl);
const isHttps = backendUrl.protocol === 'https:';
const lib = isHttps ? https : http;
const agent = new lib.Agent({ keepAlive: true, keepAliveMsecs: 30000, maxSockets: 256, maxFreeSockets: 64 });

function requestOnce(req, path) {
  return new Promise((resolve, reject) => {
    const headers = {
      host: backendUrl.host,
      accept: 'application/json',
      cookie: req.headers.cookie || '',
      'x-forwarded-proto': req.protocol || 'http',
      'x-forwarded-for': req.ip || '',
    };
    const up = lib.request({
      protocol: backendUrl.protocol,
      hostname: backendUrl.hostname,
      port: backendUrl.port || (isHttps ? 443 : 80),
      method: 'GET',
      path,
      headers,
      timeout: 25000,
      agent,
    }, (r) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let json = {};
        try { if (raw) json = JSON.parse(raw); } catch (_) { json = {}; }
        resolve({ status: r.statusCode || 502, headers: r.headers, json });
      });
    });
    up.on('timeout', () => { const e = new Error('Timeout'); e.name = 'TimeoutError'; up.destroy(e); });
    up.on('error', (e) => {
      if (!e.message) e.message = e.code || (Array.isArray(e.errors) ? e.errors.map((x) => x.code || x.message).join(' ') : 'fetch failed');
      reject(e);
    });
    up.end();
  });
}

async function call(req, res, path) {
  let r;
  for (let attempt = 0; ; attempt++) {
    try {
      r = await requestOnce(req, path);
    } catch (e) {
      if (attempt >= 1) throw e;
      await sleep(120); continue;
    }
    if ((r.status === 503 || r.status === 502) && attempt < 2) { await sleep(150 * (attempt + 1)); continue; }
    break;
  }
  const sc = r.headers['set-cookie'];
  if (sc && sc.length) res.append('Set-Cookie', sc);
  return { status: r.status, json: r.json };
}

module.exports = { call, ANON_CTX };
