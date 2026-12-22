# বাসবন্ধু (BusBondhu)

🌐 Live: https://busbondhu.zerostudio.tech

A [Zero Conflict](https://zeroconflict.tech) product.

ঢাকায় নতুন? বাসবন্ধু পথ দেখাবে।

A Bangla-first Dhaka city bus guide for newcomers: which bus to take, where to board and get down, route stops, transfer plans, and fare expectations.

## Features

- 196 bus routes / 285 stoppages, fully Bangla UI (English search works)
- From → To search with direct buses and step-by-step transfer plans
- "আমার কাছের স্টপেজ" (nearest stops): browser geolocation, computed on-device only (never stored or sent), approximate distances in Bangla
- Interactive map with per-theme route-line styles (ঢাকার বাস cream default, Sobuj, Dark)
- Pink bus clearly marked women-only (শুধু নারীদের জন্য) everywhere
- Fares are expectations only — আনুমানিক, শুধু ধারণা; minimum fare ৳10 for everyone including students
- Area/landmark search (Dhanmondi, Puran Dhaka, Uttara sectors, Bashundhara City vs residential area)
- "ভুল জানান" (report error) on result cards, transfer plans, route detail and footer: structured Bangla report via mailto to the owner, with copy-to-clipboard fallback for Messenger/WhatsApp; nothing is stored on the site
- Installable PWA: offline app shell + route data (service worker), Bangla install prompt, offline indicator; favorites, recent searches and theme choice persist in localStorage
- Per-route SEO pages: 50 static Bangla pages for popular from→to queries (e.g. `/route/mirpur-10-to-gulistan/`) plus a hub at `/route/`, generated from `js/data.js` so each page lists only real direct buses, with fare expectation, Pink women-only marking, FAQ structured data and a deep link back into app search (`/?from=…&to=…#searchCard`)

## Project structure

```
index.html                  Page markup; links the CSS/JS below
css/style.css               All styles, including the 3 themes
js/data.js                  Bus routes, stops, places, fare rates (data only)
js/app.js                   Search, map and UI logic
assets/leaflet.css          Leaflet 1.9.4 styles (vendored)
assets/leaflet.js           Leaflet 1.9.4 (vendored)
assets/favicon.webp         Favicon / social preview image
assets/theme-cream-bus-hero.webp   Hero artwork, ঢাকার বাস (cream) theme
assets/theme-dark-map.webp         Hero artwork, Dark theme
assets/icon-192.png / icon-512.png  PWA icons (generated from favicon.webp artwork)
manifest.webmanifest         PWA manifest (বাসবন্ধু, standalone, cream theme)
sw.js                       Service worker: versioned offline cache
route/<from>-to-<to>/       Generated static SEO page per popular route query
route/index.html            Generated hub listing all route pages
tools/generate-route-pages.js  Regenerates route/ pages + sitemap.xml from js/data.js
robots.txt / sitemap.xml    Crawler rules; sitemap lists home, hub and route pages
```

To update bus data, edit `js/data.js` only, then regenerate the route pages and sitemap:

```bash
node tools/generate-route-pages.js
```

To change design, edit `css/style.css` (route pages carry their own inline cream-theme CSS from the generator).

## Run

Serve the folder with any static server, then open it in a browser:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly also works in most browsers, but PWA install/offline needs http(s) (the service worker does not register on `file://`). Map tiles and Bangla fonts load from the internet when available and are runtime-cached for offline reuse; everything else is local.

## Deploy (Vercel)

Live: https://busbondhu.zerostudio.tech — Vercel project `bus-bondhu`, static site, no build step (`vercel.json` only sets `cleanUrls`; framework/build/output settings are all default/null).

⚠️ Before git-linking Vercel to this repo, the 5 binary images must exist in `assets/` on GitHub (`favicon.webp`, `theme-cream-bus-hero.webp`, `theme-dark-map.webp`, `icon-192.png`, `icon-512.png`). They cannot be pushed through Muse's GitHub connector (text/UTF-8 only), so upload them once via GitHub web: repo → `assets` folder → **Add file → Upload files**. If Vercel is git-linked before that, the next push-triggered deploy will serve a site with broken hero images, favicon and PWA icons.

Safe sequence: (1) upload the 5 images to `assets/` on GitHub and confirm they show in the repo, (2) Vercel dashboard → project `bus-bondhu` → Settings → Git → Connect Git Repository → `lucifer100xx/Bus-Bondhu`, production branch `main`, (3) trigger/check the first git deploy and verify https://busbondhu.zerostudio.tech plus `/assets/theme-cream-bus-hero.webp` return 200 before relying on auto-deploy. Until then, production deploys are manual and pushes to this repo do not change the live site.

## Data notes

Data collected and cross-checked from public sources (Bus Mama, DhakaBusRoute, SmartRouteBD, KoyJabo, AllOfBD, news/gazette). Most sites copy an old 2021–23 lineage and sources conflict on some routes, so this is a best-effort guide with conflicts noted — not an official dataset. Routes can change; ask before boarding.
