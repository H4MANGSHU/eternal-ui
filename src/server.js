'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const compression = require('compression');
const helmet = require('helmet');
const cfg = require('./config');
const makeProxy = require('./proxy');
const backend = require('./backend');
const { renderAvatar } = require('./avatar');

const rootDir = fs.existsSync(path.join(process.cwd(), 'views')) ? process.cwd() : path.join(__dirname, '..');
const app = express();
app.disable('x-powered-by');
if (cfg.isProd) app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(rootDir, 'views'));
app.set('view cache', true);
app.set('etag', 'strong');

// Health check sits before hostGuard so AWS ALB / ECS target-group checks using container IPs succeed.
app.get('/healthz', (req, res) => res.json({ ok: true }));

// ---- host guard: unknown Host → 421, non-canonical host → canonical origin (keeps cookies + OAuth on one origin) ----
app.use((req, res, next) => {
  const host = (req.headers.host || '').toLowerCase();
  if (!cfg.allowedHosts.includes(host)) return res.status(421).type('text').send('Misdirected request');
  if (host !== cfg.canonicalHost && (req.method === 'GET' || req.method === 'HEAD')) return res.redirect(308, cfg.origin + req.originalUrl);
  next();
});
const baseCsp = {
  'default-src': ["'self'"], 'script-src': ["'self'", 'https://cdn.jsdelivr.net'], 'style-src': ["'self'"], 'img-src': ["'self'", 'data:'], 'media-src': ["'self'"],
  'font-src': ["'self'"], 'connect-src': ["'self'"], 'frame-src': ["'none'"], 'form-action': ["'self'", 'https://accounts.google.com'],
  'object-src': ["'none'"], 'base-uri': ["'self'"], 'frame-ancestors': ["'none'"], ...(cfg.isProd ? { 'upgrade-insecure-requests': [] } : {}),
};
const checkoutCsp = {
  ...baseCsp,
  'script-src': ["'self'", 'https://cdn.jsdelivr.net', 'https://checkout.razorpay.com'],
  'frame-src': ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
  'connect-src': ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
  'img-src': ["'self'", 'data:', 'https://cdn.razorpay.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
};
const stdHelmet = helmet({ contentSecurityPolicy: { useDefaults: false, directives: baseCsp }, crossOriginEmbedderPolicy: false, referrerPolicy: { policy: 'strict-origin-when-cross-origin' } });
const chkHelmet = helmet({ contentSecurityPolicy: { useDefaults: false, directives: checkoutCsp }, crossOriginEmbedderPolicy: false, referrerPolicy: { policy: 'strict-origin-when-cross-origin' } });
app.use((req, res, next) => (req.path === '/checkout' ? chkHelmet : stdHelmet)(req, res, next));
app.use(compression({ threshold: 1024, level: 1 }));

// PERF: HTML is per-visitor (cookies/CSRF) so it is never shared, but 'no-cache' + strong ETag lets the browser keep it in the back/forward cache
// and answer revalidations with a cheap 304. (Static assets below keep their long immutable caching.)
app.use((req, res, next) => { if (req.method === 'GET' || req.method === 'HEAD') res.set('Cache-Control', 'private, no-cache'); next(); });
// Chromium: pre-render the page a visitor is about to open (on hover/press) so the click feels instant. Never touches cart/checkout/auth/api.
app.use((req, res, next) => { if (req.method === 'GET') res.set('Speculation-Rules', '"/speculation.json"'); next(); });
app.get('/speculation.json', (req, res) => res.type('application/speculationrules+json').set('Cache-Control', 'public, max-age=3600').send(JSON.stringify({
  prerender: [{ source: 'document', eagerness: 'moderate', where: { and: [
    { href_matches: '/*' },
    { not: { href_matches: ['/cart*', '/checkout*', '/orders*', '/login*', '/auth/*', '/api/*', '/media/*', '/speculation.json'] } },
    { not: { selector_matches: '[data-add],[rel~=nofollow]' } }] } }],
})));

// ---- reverse proxy to the backend (with L1 RAM cache for immutable SVGs & real CSV photos <1ms) ----
const proxy = makeProxy(cfg.backendUrl);
const svgMem = new Map();
app.get(['/media/p/:id/:n.svg', '/media/l/:id.svg', '/media/r/:key/:file'], async (req, res, next) => {
  const key = req.originalUrl;
  const hit = svgMem.get(key);
  if (hit) {
    return res.status(200).set({
      'Content-Type': hit.ct,
      'Cache-Control': hit.cc,
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    }).send(hit.buf);
  }
  try {
    const r = await fetch(cfg.backendUrl + key, { headers: { host: new URL(cfg.backendUrl).host } });
    if (r.status !== 200) return res.status(r.status).end();
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || 'image/jpeg';
    const cc = r.headers.get('cache-control') || 'public, max-age=31536000, immutable';
    if (svgMem.size > 4000) svgMem.clear();
    svgMem.set(key, { buf, ct, cc });
    res.status(200).set({ 'Content-Type': ct, 'Cache-Control': cc, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" }).send(buf);
  } catch (e) { next(e); }
});
app.use(['/api', '/auth', '/media/p', '/media/l', '/media/u', '/media/r'], proxy);

// ---- static assets (cache-busted) ----
const pub = path.join(rootDir, 'public');
const assetV = (() => {
  const h = crypto.createHash('md5');
  try {
    for (const d of ['css', 'js']) for (const f of fs.readdirSync(path.join(pub, d)).sort()) h.update(fs.statSync(path.join(pub, d, f)).mtimeMs + f);
  } catch (_) { h.update('v1'); }
  return h.digest('hex').slice(0, 8);
})();
const longCache = cfg.isProd ? { maxAge: '365d', immutable: true } : { maxAge: 0 };
app.use('/css', express.static(path.join(pub, 'css'), longCache));
app.use('/js', express.static(path.join(pub, 'js'), longCache));
app.use('/img', express.static(path.join(pub, 'img'), { maxAge: '365d', immutable: true, index: false }));
app.use('/fonts', express.static(path.join(pub, 'fonts'), { maxAge: '365d', immutable: true, index: false }));
app.use('/media-files', express.static(path.join(pub, 'media'), { maxAge: '30d', index: false })); // optional real photos/films
app.get('/favicon.svg', (req, res) => res.type('image/svg+xml').set('Cache-Control', 'public, max-age=604800').send(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0c0c0c"/><text x="32" y="45" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="36" fill="#f2f2f0">E</text></svg>'));
app.get('/favicon.ico', (req, res) => res.redirect(301, '/favicon.svg'));
app.get('/avatar/:seed.svg', (req, res) => {
  res.type('image/svg+xml').set({ 'Cache-Control': 'public, max-age=86400, immutable', 'Content-Security-Policy': "default-src 'none'" }).send(renderAvatar(req.params.seed));
});
app.get('/manifest.webmanifest', (req, res) => res.type('application/manifest+json').set('Cache-Control', 'public, max-age=86400').json({
  name: 'EternalHouse — Style Never Dies',
  short_name: 'EternalHouse',
  start_url: '/',
  display: 'standalone',
  background_color: '#f4f2ef',
  theme_color: '#f4f2ef',
  icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
}));

// ---- pages ----
const USD_INR_RATE = 92.5;
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const usd = (n) => '$' + (Number(n || 0) / USD_INR_RATE).toFixed(2);
const CATS = [
  'Shoes', 'Skincare', 'Glasses & sunglasses', 'Shirts',
  'Belts', 'Outfits', 'Accessories', 'Pants',
  'Thrift / vintage', 'T-shirts', 'Watches', 'Rings',
];
const CAT_LABEL = {
  Shoes: 'Shoes',
  Skincare: 'Skincare',
  'Glasses & sunglasses': 'Glasses & Sunglasses',
  Shirts: 'Shirts',
  Belts: 'Belts',
  Outfits: 'Outfits',
  Accessories: 'Accessories',
  Pants: 'Pants',
  'Thrift / vintage': 'Thrift / Vintage',
  'T-shirts': 'T-Shirts',
  Watches: 'Watches',
  Rings: 'Rings',
  Footwear: 'Shoes',
  Accessory: 'Accessories',
  Outfit: 'Outfits',
  Dress: 'Thrift / Vintage',
};
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function view(res, name, ctx, data) {
  const c = ctx || backend.ANON_CTX;
  // Admin dashboard link is intentionally never exposed in the storefront UI
  res.render(name, {
    v: assetV, inr, usd, dashboardUrl: '',
    user: c.user, cartCount: c.cartCount,
    wishlistCount: c.wishlistCount || 0,
    wishlistIds: Array.isArray(c.wishlistIds) ? c.wishlistIds : [],
    csrf: c.csrf, cfg: c.cfg, ...data,
  });
}
// Fetch page data; map the backend's status codes to the right storefront behaviour.
async function load(req, res, apiPath, { auth = false } = {}) {
  const r = await backend.call(req, res, apiPath);
  if (r.status === 401 && auth) { res.redirect('/login?next=' + encodeURIComponent(req.originalUrl)); return null; }
  if (r.status === 404) { let ctx = null; try { ctx = (await backend.call(req, res, '/api/me')).json.ctx; } catch (_) { /* backend busy: render 404 anonymously */ } view(res.status(404), '404', ctx, { title: 'Not found' }); return null; }
  if (r.status >= 400) { const e = new Error(r.json.error || 'Backend error'); e.status = r.status; throw e; }
  if (!r.json || !r.json.ctx) { const e = new Error('Bad response from backend'); e.status = 502; throw e; }
  return r.json;
}

app.get('/', wrap(async (req, res) => {
  const d = await load(req, res, '/api/home'); if (!d) return;
  view(res, 'index', d.ctx, { title: 'EternalHouse — Style Never Dies', top: d.top, heroEditorial: d.heroEditorial || [], cats: d.cats, stats: d.stats, looks: d.looks, brands: d.brands, spot: d.spot, showcase: d.showcase || {}, shoeStage: d.shoeStage || [], shoeFloatHint: true, CAT_LABEL, CATS });
}));
app.get('/shop', wrap(async (req, res) => {
  const d = await load(req, res, '/api/shop' + req.originalUrl.slice('/shop'.length)); if (!d) return;
  view(res, 'shop', d.ctx, { title: 'Shop — EternalHouse', items: d.items, total: d.total, page: d.page, pages: d.pages, limit: d.limit || 24, f: d.f, brands: d.brands || [], sizes: d.sizes || [], colors: d.colors || [], CATS, CAT_LABEL });
}));
app.get('/product/:slug', wrap(async (req, res) => {
  const d = await load(req, res, '/api/product/' + encodeURIComponent(req.params.slug)); if (!d) return;
  view(res, 'product', d.ctx, { title: `${d.p.brand} ${d.p.name} — EternalHouse`, p: d.p, related: d.related, CAT_LABEL });
}));
app.get(['/saved', '/wishlist'], wrap(async (req, res) => {
  const d = await load(req, res, '/api/wishlist'); if (!d) return;
  view(res, 'saved', d.ctx, { title: 'Saved Favorites — EternalHouse', items: d.items || [], count: d.count || 0, nav: 'saved' });
}));
app.get('/coupons', wrap(async (req, res) => {
  const r = await backend.call(req, res, '/api/coupons');
  if (r.status === 401) {
    const me = await load(req, res, '/api/me'); if (!me) return;
    return view(res, 'coupons', me.ctx, { title: 'Coupons — EternalHouse', coupons: [], appliedCoupon: null, flatDiscount: 50, guest: true });
  }
  if (r.status >= 400) { const e = new Error((r.json && r.json.error) || 'Backend error'); e.status = r.status; throw e; }
  const d = r.json;
  view(res, 'coupons', d.ctx, { title: 'Coupons — EternalHouse', coupons: d.coupons || [], appliedCoupon: d.appliedCoupon || null, flatDiscount: d.flatDiscount || 50, guest: false });
}));
app.get('/cart', wrap(async (req, res) => {
  const hasSess = Boolean(req.headers.cookie && /\brs\.sid=/.test(req.headers.cookie));
  const [d, cRes] = await Promise.all([
    load(req, res, '/api/cart'),
    hasSess ? backend.call(req, res, '/api/coupons').catch(() => ({ status: 500, json: {} })) : Promise.resolve({ status: 401, json: {} }),
  ]);
  if (!d) return;
  const coupons = (cRes && cRes.status === 200 && cRes.json && cRes.json.coupons) ? cRes.json.coupons : [];
  view(res, 'cart', d.ctx, { title: 'Shopping Bag — EternalHouse', items: d.items, t: d.totals, FREE: d.free || 499, coupons });
}));
app.get('/policies', wrap(async (req, res) => {
  const d = await load(req, res, '/api/me'); if (!d) return;
  view(res, 'policies', d.ctx, { title: 'Shipping & Cancellation Policy — EternalHouse' });
}));
app.get('/checkout', wrap(async (req, res) => {
  const d = await load(req, res, '/api/checkout', { auth: true }); if (!d) return;
  if (!d.items.length) return res.redirect('/cart');
  view(res, 'checkout', d.ctx, { title: 'Checkout — EternalHouse', items: d.items, t: d.totals });
}));
app.get('/orders', wrap(async (req, res) => {
  const d = await load(req, res, '/api/orders', { auth: true }); if (!d) return;
  view(res, 'orders', d.ctx, { title: 'Your orders — EternalHouse', orders: d.orders });
}));
app.get('/account', wrap(async (req, res) => {
  const d = await load(req, res, '/api/me', { auth: true }); if (!d) return;
  if (!d.ctx.user) return res.redirect('/login?next=%2Faccount');
  view(res, 'account', d.ctx, { title: 'Account & Security — EternalHouse' });
}));
app.get('/orders/:no/receipt.pdf', wrap(async (req, res) => {
  const apiUrl = `${cfg.backendUrl}/api/orders/${encodeURIComponent(req.params.no)}/receipt.pdf`;
  const r = await fetch(apiUrl, {
    headers: { host: new URL(cfg.backendUrl).host, cookie: req.headers.cookie || '' },
  });
  if (r.status === 401) return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
  if (r.status === 404) {
    let ctx = null; try { ctx = (await backend.call(req, res, '/api/me')).json.ctx; } catch (_) {}
    return view(res.status(404), '404', ctx, { title: 'Not found' });
  }
  if (r.status >= 400) { const e = new Error('Could not generate PDF receipt'); e.status = r.status; throw e; }
  const buf = Buffer.from(await r.arrayBuffer());
  const safeName = String(req.params.no || '').replace(/[^A-Za-z0-9_-]/g, '');
  res.status(200).set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': r.headers.get('content-disposition') || `attachment; filename="EternalHouse-Receipt-${safeName}.pdf"`,
    'Content-Length': String(buf.length),
    'Cache-Control': 'private, no-store',
  }).send(buf);
}));
app.get('/orders/:no', wrap(async (req, res) => {
  const d = await load(req, res, '/api/orders/' + encodeURIComponent(req.params.no), { auth: true }); if (!d) return;
  view(res, 'order', d.ctx, {
    title: `Order ${d.o.order_no} — EternalHouse`,
    o: d.o, items: d.items, tracking: d.tracking,
    earnedCoupon: d.earnedCoupon || null,
    customerOrderCount: d.customerOrderCount || 1,
  });
}));

const safeNext = (n) => (typeof n === 'string' && n.length <= 300 && n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') && !/[\u0000-\u001f]/.test(n) ? n : '/');
app.get('/login', wrap(async (req, res) => {
  const d = await load(req, res, '/api/me'); if (!d) return;
  if (d.ctx.user) return res.redirect(safeNext(req.query.next));
  const errs = { not_configured: 'Google sign-in is not set up on this server yet.', expired: 'That sign-in attempt expired (or your browser blocked cookies). Please try again.',
    unverified: 'Your Google email is not verified.', failed: 'Google sign-in failed. Please try again.', access_denied: 'Sign-in was cancelled.',
    bad_client: 'Google rejected this site’s credentials. The site owner needs to check the Google client ID and secret.',
    invalid_request: 'Google could not start the sign-in. Please try again.', redirect_uri_mismatch: 'Google sign-in is misconfigured (redirect URI mismatch).',
    badcreds: 'Incorrect email or password.', locked: 'Too many attempts. Please wait a few minutes.', pw_not_configured: 'Password sign-in is not set up.' };
  const resetMode = req.query.mode === 'reset';
  const signupMode = req.query.mode === 'signup';
  const resetEmail = String(req.query.email || '').trim().slice(0, 120);
  view(res, 'login', d.ctx, { title: signupMode ? 'Create Account — EternalHouse' : 'Sign in — EternalHouse', next: safeNext(req.query.next), error: errs[req.query.e] || (req.query.e ? 'Sign-in error.' : ''), resetMode, signupMode, resetEmail });
}));

app.use(wrap(async (req, res) => {
  let ctx = null; try { ctx = (await backend.call(req, res, '/api/me')).json.ctx; } catch (_) { /* backend down */ }
  view(res.status(404), '404', ctx, { title: 'Not found' });
}));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status || (err.name === 'TimeoutError' || /fetch failed|ECONNREFUSED/.test(err.message + (err.cause || '')) ? 503 : 500);
  if (status >= 500) console.error('[error]', err.message, err.cause ? `(${err.cause.code || err.cause.message})` : '');
  if (res.headersSent) return res.destroy();
  view(res.status(status), 'error', null, { title: 'Error', status, message: status === 503 ? 'We are very busy — please retry in a moment.' : 'Something went wrong.' });
});

if (require.main === module) {
  const server = app.listen(cfg.port, () => console.log(`EternalHouse UI listening on ${cfg.origin} → backend ${cfg.backendUrl} (${cfg.isProd ? 'production' : 'development'})`));
  const stop = () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(1), 5000).unref(); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
module.exports = app;
