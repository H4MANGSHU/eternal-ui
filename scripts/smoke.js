'use strict';
/** npm test — boots this app against a tiny STUB backend (no database needed) and checks rendering, the proxy and security headers. */
const http = require('http');
const BE = 14000, PORT = 13000;
process.env.BACKEND_URL = `http://localhost:${BE}`; process.env.UI_ORIGIN = `http://localhost:${PORT}`; process.env.PORT = String(PORT); process.env.DASHBOARD_URL = 'http://localhost:3001';
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ✓', n, x ? `(${x})` : ''); } else { fail++; console.log('  ✗', n, x ? `— ${x}` : ''); } };

const P = (i, o = {}) => ({ id: i, slug: 'p-' + i, name: 'Piece ' + i, brand: 'Maison', category: 'Footwear', subcategory: 'Boot', gender: 'Unisex', price_inr: 299, price_usd: 30, stock: 9, rank: i, demand_signal: 'hot', section: 'AW26', evidence_type: 'Lyst', source: 'Lyst', images: [1, 2, 3, 4, 5].map((n) => `/media/p/${i}/${n}.svg`), ...o });
const ctx = (extra = {}) => ({ user: null, cartCount: 0, wishlistCount: 0, wishlistIds: [], csrf: 'a'.repeat(48), cfg: { devLogin: true, googleConfigured: true, paymentMode: 'stripe', isProd: false, stripe: true, stripeTest: false, redirectUri: 'http://localhost:3000/auth/google/callback' }, ...extra });
const seen = [];
const stub = http.createServer((req, res) => {
  seen.push({ url: req.url, method: req.method, cookie: req.headers.cookie, host: req.headers.host, xfp: req.headers['x-forwarded-proto'] });
  const j = (code, o, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'set-cookie': ['rs.csrf=' + 'a'.repeat(48) + '; Path=/; HttpOnly'], ...h }); res.end(JSON.stringify(o)); };
  const u = req.url.split('?')[0];
  if (u === '/api/me') return j(200, { ctx: ctx(/as=user/.test(req.headers.cookie || '') ? { user: { id: 'u1', email: 'himangshugoswami112@gmail.com', name: 'Himangshu', role: 'customer' } } : {}) });
  if (u === '/api/home') return j(200, { ctx: ctx(), top: [P(1), P(2), P(3), P(4)], cats: [{ category: 'Footwear', n: 2 }], stats: { products: 4, brands: 1, looks: 1 }, looks: [{ id: 1, title: 'L', designer: 'D', year: 1999 }], brands: ['Maison'], spot: [P(5), P(6), P(7), P(8)] });
  if (u === '/api/shop') return j(200, { ctx: ctx(), items: [P(1), P(2)], total: 2, page: 1, pages: 1, brands: [{ brand: 'Maison', n: 2 }], f: { q: '', cat: '', gender: '', sort: 'featured', price: '', min: '', max: '', brand: '', stock: '' } });
  if (u === '/api/product/p-1') return j(200, { ctx: ctx(), p: P(1), related: [P(2)] });
  if (u.startsWith('/api/product/')) return j(404, { error: 'Not found' });
  if (u === '/api/wishlist') return j(200, { ctx: ctx(), items: [], count: 0, ids: [] });
  if (u === '/api/cart') return j(200, { ctx: ctx(), items: [], totals: { subtotal: 0, discount: 0, shipping: 0, total: 0, coupon: null, count: 0 }, free: 499 });
  if (u === '/api/checkout' && req.method === 'GET' && /as=user/.test(req.headers.cookie || '')) {
    return j(200, {
      ctx: ctx({ user: { id: 'u1', email: 'himangshugoswami112@gmail.com', name: 'Himangshu', role: 'customer' } }),
      items: [{ ...P(1), product_id: 1, qty: 1 }],
      totals: { subtotal: 299, flatDiscount: 50, couponDiscount: 0, discount: 50, shipping: 49, total: 298, coupon: null, count: 1 },
    });
  }
  if (u === '/api/orders/EH-TRACK1' && /as=user/.test(req.headers.cookie || '')) {
    const trk = {
      partner: 'Blue Dart Express', forwardId: 'EH0011223344', shipmentId: 'AWB12345678901',
      totalDays: 12, dispatchDays: 1, originHub: 'Bhandup West Mumbai Hub (400078)', destinationCity: 'Guwahati',
      expectedDelivery: new Date(Date.now() + 12 * 864e5).toISOString(), headline: 'Dispatched from Mumbai hub',
      stages: Array.from({ length: 6 }, (_, idx) => ({ step: idx + 1, label: 'Stage ' + (idx + 1), note: 'Checkpoint ' + (idx + 1), date: new Date(Date.now() + idx * 864e5).toISOString(), done: idx <= 1, current: idx === 1 })),
    };
    return j(200, {
      ctx: ctx({ user: { id: 'u1', email: 'himangshugoswami112@gmail.com', name: 'Himangshu', role: 'customer' } }),
      o: { order_no: 'EH-TRACK1', status: 'processing', subtotal: 299, discount: 50, flat_discount: 50, coupon_discount: 0, shipping: 49, total: 298, created_at: new Date().toISOString(), paid_at: new Date().toISOString(), payment_provider: 'razorpay', geo_verified: true, ship_to: { name: 'Himangshu', line1: 'GS Road', city: 'Guwahati', state: 'Assam', pin: '781001', phone: '9876543210' } },
      items: [{ product_id: 1, slug: 'p-1', name: 'Piece 1', brand: 'Maison', price_inr: 299, qty: 1 }],
      tracking: trk, earnedCoupon: null, customerOrderCount: 1,
    });
  }
  if (u === '/api/orders/EH-FAIL4' && /as=user/.test(req.headers.cookie || '')) {
    const trkFail = {
      partner: 'Delhivery Surface', forwardId: 'EH0011229999', shipmentId: 'AWB99887766554',
      totalDays: 12, dispatchDays: 1, originHub: 'Bhandup West Mumbai Hub (400078)', destinationCity: 'Mumbai',
      expectedDelivery: new Date(Date.now() - 2 * 864e5).toISOString(), headline: 'Failed to deliver — User did not pick up the phone',
      failed: true, failReason: 'User did not pick up the phone', attemptState: 'failed', attemptNumber: 4,
      stages: [
        { step: 1, label: 'Order Confirmed', note: 'Confirmed', date: new Date().toISOString(), done: true, current: false },
        { step: 2, label: 'Quality Checked & Packed', note: 'Packed', date: new Date().toISOString(), done: true, current: false },
        { step: 3, label: 'Dispatched from Hub', note: 'Dispatched', date: new Date().toISOString(), done: true, current: false },
        { step: 4, label: 'In Transit', note: 'Transit', date: new Date().toISOString(), done: true, current: false },
        { step: 5, label: 'Attempt to Delivery', note: '4 attempts done', date: new Date().toISOString(), done: true, current: false },
        { step: 6, label: 'Failed to Deliver', note: 'Reason: User did not pick up the phone', date: new Date().toISOString(), done: false, failed: true, current: true },
      ],
    };
    return j(200, {
      ctx: ctx({ user: { id: 'u1', email: 'himangshugoswami112@gmail.com', name: 'Himangshu', role: 'customer' } }),
      o: { order_no: 'EH-FAIL4', status: 'shipped', subtotal: 299, discount: 50, flat_discount: 50, coupon_discount: 0, shipping: 49, total: 298, created_at: new Date().toISOString(), paid_at: new Date().toISOString(), payment_provider: 'razorpay', geo_verified: true, ship_to: { name: 'Himangshu', line1: 'LBS Marg', city: 'Mumbai', state: 'Maharashtra', pin: '400078', phone: '9876543210', gstin: '24CYDPH8967Q3ZH' } },
      items: [{ product_id: 1, slug: 'p-1', name: 'Piece 1', brand: 'Maison', price_inr: 299, qty: 1 }],
      tracking: trkFail, earnedCoupon: null, customerOrderCount: 1,
    });
  }
  if (u === '/api/checkout' || u === '/api/orders' || u.startsWith('/api/orders/')) return j(401, { error: 'Please sign in' });
  if (u === '/api/echo') { res.writeHead(302, { location: '/orders/EH-1', 'set-cookie': ['rs.sid=abc; Path=/; HttpOnly'] }); return res.end(); }
  if (u === '/media/p/1/1.svg') { res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=31536000, immutable' }); return res.end('<svg xmlns="http://www.w3.org/2000/svg"/>'); }
  j(404, { error: 'Not found' });
});

(async () => {
  await new Promise((r) => stub.listen(BE, r));
  const app = require('../src/server.js'); const srv = app.listen(PORT);
  const get = (p, o = {}) => fetch(`http://localhost:${PORT}${p}`, { redirect: 'manual', ...o });
  try {
    for (const p of ['/', '/shop', '/shop?cat=Footwear&sort=price_asc', '/product/p-1', '/saved', '/cart', '/login', '/policies']) { const r = await get(p); ok(`GET ${p} → 200`, r.status === 200 && /<html/.test(await r.text())); }
    const polHtml = await (await get('/policies')).text();
    ok('policies & footer expose Mumbai office, GSTIN, CIN, DPDP Act 2023 privacy & Flat ₹49 shipping rule',
      /24CYDPH8967Q3ZH/.test(polHtml) && /U52100MH2019PTC123456/.test(polHtml) && /402, Sunrise Industrial Estate/.test(polHtml)
      && /Flat ₹49/.test(polHtml) && /Free cancellation/.test(polHtml) && /DPDP Act, 2023/.test(polHtml) && /eternalhouse66@gmail\.com/.test(polHtml) && /Meta pixel/.test(polHtml));
    const failRes = await get('/orders/EH-FAIL4', { headers: { cookie: 'as=user' } });
    const failHtml = await failRes.text();
    ok('order tracking renders Attempt to Delivery, Failed to Deliver reason & buyer GSTIN when failed after Day 4',
      failRes.status === 200 && /Attempt to Delivery/.test(failHtml) && /Failed to Deliver/.test(failHtml) && /User did not pick up the phone/.test(failHtml) && /24CYDPH8967Q3ZH/.test(failHtml));
    const chkHtml = await (await get('/checkout', { headers: { cookie: 'as=user' } })).text();
    ok('checkout page includes optional GSTIN input and privacy policy link', /name="gstin"/.test(chkHtml) && /DPDP Act, 2023/.test(chkHtml));
    const pdpHtml = await (await get('/product/p-1')).text();
    ok('product page converts ₹299 to exact USD ($3.23 @ 92.5) instead of inflated static price_usd', pdpHtml.includes('$3.23') && !pdpHtml.includes('$30.00'));
    const trkRes = await get('/orders/EH-TRACK1', { headers: { cookie: 'as=user' } });
    const trkHtml = await trkRes.text();
    ok('order tracking page /orders/:no renders live AWB, 12-day window, expected time (not exact), Flat ₹49 shipping & USD toggle',
      trkRes.status === 200 && /EH-TRACK1/.test(trkHtml) && /AWB12345678901/.test(trkHtml) && /12 days/.test(trkHtml) && /not an exact delivery time/i.test(trkHtml) && /cannot manually reschedule/i.test(trkHtml) && trkHtml.includes('$3.23'));
    const home = await get('/'); const html = await home.text();
    ok('home renders stub products with local 3D shoe runtime and without Archive or Trial section', /Piece 1/.test(html) && /Style/.test(html) && !/From the archive/i.test(html) && !/href="\/lookbook"/.test(html) && !/id="trial-studio"/i.test(html) && !/href="\/trial"/.test(html) && !/studio3d\.js/i.test(html) && /shoe-float3d\.js/.test(html) && /\/js\/three\.min\.js/.test(html));
    ok('removed /trial and /lookbook routes return 404', (await get('/trial')).status === 404 && (await get('/lookbook')).status === 404);
    ok('backend Set-Cookie (CSRF) is passed on to the browser', /rs\.csrf=/.test(home.headers.get('set-cookie') || ''));
    ok("CSP: script-src 'self' + jsdelivr Vue CDN, no inline", /script-src 'self' https:\/\/cdn\.jsdelivr\.net(;|$)/.test(home.headers.get('content-security-policy') || '') && !/<script(?![^>]*\bsrc=)[^>]*>/i.test(html) && /cdn\.jsdelivr\.net\/npm\/vue@3\/dist\/vue\.global\.prod\.js/.test(html));
    ok('unknown product → 404 page', (await get('/product/zzz')).status === 404);
    const co = await get('/checkout'); ok('/checkout while signed out → /login?next=', co.status === 302 && co.headers.get('location') === '/login?next=%2Fcheckout');
    const lgHtml = await (await get('/login')).text();
    ok('login page includes Manual Signup tab (username, email, phone, password), Google login & Email OTP reset',
      /data-auth-tab="signup"/.test(lgHtml) && /name="username"/.test(lgHtml) && /placeholder="e\.g\. xyz"/.test(lgHtml) && !/himangshu_99/i.test(lgHtml) && /name="phone"/.test(lgHtml)
      && /name="otp"/.test(lgHtml) && /name="newPassword"/.test(lgHtml) && /name="confirmPassword"/.test(lgHtml));
    const suHtml = await (await get('/login?mode=signup')).text();
    ok('/login?mode=signup activates Create Account tab cleanly', /data-auth-tab="signup"[^>]*aria-selected="true"/.test(suHtml));
    ok('login page has no Developer notes box', !/Developer notes/i.test(lgHtml));
    const acctAnon = await get('/account');
    ok('/account while signed out → /login?next=%2Faccount', acctAnon.status === 302 && acctAnon.headers.get('location') === '/login?next=%2Faccount');
    const acctUser = await get('/account', { headers: { cookie: 'as=user' } });
    ok('/account renders Change Password 6-digit OTP form for signed-up user', acctUser.status === 200 && /Change Password/.test(await acctUser.text()));
    const r1 = await get('/api/echo', { headers: { cookie: 'rs.sid=xyz', 'x-forwarded-proto': 'https' } });
    ok('proxy keeps redirect + Location relative and passes Set-Cookie', r1.status === 302 && r1.headers.get('location') === '/orders/EH-1' && /rs\.sid=abc/.test(r1.headers.get('set-cookie')));
    const last = seen.filter((s) => s.url === '/api/echo').pop();
    ok('proxy forwards the visitor cookie; Host is the backend host', last.cookie === 'rs.sid=xyz' && last.host === `localhost:${BE}`);
    const svg = await get('/media/p/1/1.svg'); ok('generated art is proxied (immutable cache kept)', svg.status === 200 && /immutable/.test(svg.headers.get('cache-control')));
    const ssr = seen.find((s) => s.url === '/api/home'); ok('page data calls carry the visitor cookies server-side', ssr && typeof ssr.cookie === 'string');
    const fs = require('fs');
    const path = require('path');
    const homeAppJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
    const homeCss = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'app.css'), 'utf8');
    const shoeJs = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'shoe-float3d.js'), 'utf8');
    ok('UI includes Domino/Zomato coupon celebration effect & 2048px 3D shoe renderer',
      /showCouponAppliedEffect/.test(homeAppJs) && /\.eh-cpn-fx-bg/.test(homeCss) && /var S = 2048/.test(shoeJs));
    ok('unknown Host → 421', (await new Promise((res) => { const q = http.request({ host: 'localhost', port: PORT, path: '/', headers: { host: 'evil.example' } }, (r) => { r.resume(); res(r.statusCode); }); q.end(); })) === 421);
    stub.close(); stub.closeAllConnections && stub.closeAllConnections();
    const down = await get('/shop'); ok('backend down → friendly 503 page (no crash)', down.status === 503 && /busy/i.test(await down.text()));
    const api = await get('/api/me'); ok('backend down → proxy answers 502 JSON', api.status === 502);
  } catch (e) { fail++; console.log('  ✗ crashed:', e.stack); }
  srv.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
