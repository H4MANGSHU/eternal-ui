# EternalHouse — UI (storefront)

Server-rendered storefront (Express + EJS, CSP-strict, no inline scripts). It owns **only** presentation: templates, CSS, browser JS and
optional product photos/films. All data comes from the backend repo.

```
src/server.js   pages (/, /shop, /product/:slug, /lookbook, /cart, /checkout, /orders, /orders/:no, /login) + proxy
src/proxy.js    forwards /api, /auth, /media/p, /media/l to the backend (streams bodies, keeps cookies + relative redirects)
src/backend.js  server-side calls to the backend's /api/* page-data endpoints (forwards the visitor's cookies)
views/  public/css  public/js  public/media/<RECORD_ID>/ (optional real photos 1.jpg…5.jpg and *.mp4 → served at /media-files/…)
```

## Run
```
cp .env.example .env     # BACKEND_URL, UI_ORIGIN, DASHBOARD_URL
npm install
npm start                # http://localhost:3000   (backend must be running)
npm test                 # 19 checks against a stub backend (no DB)
```
| `.env` | meaning |
|---|---|
| `BACKEND_URL` | where the API runs (server-to-server) |
| `UI_ORIGIN` | this site's public origin — **must equal `UI_ORIGIN` in the backend `.env`** |
| `DASHBOARD_URL` | public URL of the dashboard (the "Admin" link for admins; empty = hidden) |

Deploy notes: behind a TLS-terminating load balancer set `NODE_ENV=production` (enables `trust proxy`, immutable asset caching,
`upgrade-insecure-requests`). Real product photos: drop files in `public/media/<RECORD_ID>/` and re-run the backend seed with
`MEDIA_DIR=../ui/public/media`.
