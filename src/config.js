'use strict';
require('dotenv').config();
const env = process.env;
const isProd = env.NODE_ENV === 'production';
const port = parseInt(env.PORT, 10) || 3000;
const strip = (s) => (s || '').trim().replace(/\/+$/, '');
const normOrigin = (raw, fallback) => {
  const v = strip(raw) || fallback;
  if (/^https?:\/\//i.test(v)) return v;
  const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(v) ? 'http://' : 'https://';
  return proto + v;
};

const isVercel = env.VERCEL === '1';
const vercelProdHost = isVercel ? strip(env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL) : '';
const vercelOrigin = vercelProdHost ? `https://${vercelProdHost}` : '';
const defaultOrigin = isVercel && vercelOrigin ? vercelOrigin : `http://localhost:${port}`;
const rawOrigin = env.UI_ORIGIN && !(isVercel && /^http:\/\/localhost\b/i.test(env.UI_ORIGIN))
  ? env.UI_ORIGIN
  : defaultOrigin;
const rawBackend = env.BACKEND_URL && !(isVercel && /^http:\/\/localhost\b/i.test(env.BACKEND_URL))
  ? env.BACKEND_URL
  : (isVercel ? 'https://eternal-backend-henna.vercel.app' : 'http://localhost:4000');
const rawDashboard = env.DASHBOARD_URL && !(isVercel && /^http:\/\/localhost\b/i.test(env.DASHBOARD_URL))
  ? env.DASHBOARD_URL
  : (isVercel ? 'https://eternal-dashboard.vercel.app' : '');

const cfg = {
  isProd, port,
  backendUrl: normOrigin(rawBackend, 'http://localhost:4000'),
  origin: normOrigin(rawOrigin, defaultOrigin),
  dashboardUrl: rawDashboard ? normOrigin(rawDashboard, '') : '',
  allowedHosts: (env.ALLOWED_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
};
cfg.canonicalHost = new URL(cfg.origin).host.toLowerCase();
cfg.allowedHosts.push(cfg.canonicalHost);
if (env.VERCEL_URL) cfg.allowedHosts.push(strip(env.VERCEL_URL).toLowerCase());
if (env.VERCEL_BRANCH_URL) cfg.allowedHosts.push(strip(env.VERCEL_BRANCH_URL).toLowerCase());
if (env.VERCEL_PROJECT_PRODUCTION_URL) cfg.allowedHosts.push(strip(env.VERCEL_PROJECT_PRODUCTION_URL).toLowerCase());
if (!isProd) cfg.allowedHosts.push(`localhost:${port}`, `127.0.0.1:${port}`);
if (isProd && !cfg.origin.startsWith('https://')) {
  console.error('FATAL: UI_ORIGIN must be https in production');
  if (env.VERCEL !== '1') process.exit(1);
}
module.exports = cfg;
