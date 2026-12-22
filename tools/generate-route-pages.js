#!/usr/bin/env node
/* বাসবন্ধু (BusBondhu) — per-route SEO page generator.
 *
 * Generates static, crawlable pages for popular from→to queries from the
 * SAME data the app uses (js/data.js), so every page lists only buses that
 * really stop at both ends in that dataset:
 *
 *   route/<from-slug>-to-<to-slug>/index.html   one page per pair below
 *   route/index.html                            hub listing all of them
 *   sitemap.xml                                 homepage + hub + route pages
 *
 * Fare/time figures mirror estimate()/fareLabel()/fareSub() in js/app.js
 * (gazette rate, minimum ৳10 for everyone including students, ranges where
 * the fare is uncertain) and are always worded আনুমানিক / শুধু ধারণা.
 * Pink buses stay clearly marked women-only, superseded routes stay marked
 * and sorted last — same rules as the app.
 *
 * Usage:  node tools/generate-route-pages.js
 * Re-run after editing js/data.js or the PAIRS list, then redeploy.
 * The generator refuses to emit a page with no direct bus in the data.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BASE = 'https://busbondhu.zerostudio.tech';
const REPORT_EMAIL = 'me.contact.pranto@gmail.com'; /* same as js/app.js */
const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

/* Popular from→to pairs (English stop keys exactly as in js/data.js).
   Every pair is validated below: unknown stop or zero direct buses = error,
   so a page can never claim a direct bus the data does not have. */
const PAIRS = [
  ['Mirpur 10', 'Gulistan'],
  ['Gulistan', 'Mirpur 10'],
  ['Mirpur 10', 'Motijheel'],
  ['Motijheel', 'Mirpur 10'],
  ['Uttara (House Building)', 'Motijheel'],
  ['Motijheel', 'Uttara (House Building)'],
  ['Uttara (House Building)', 'Gulistan'],
  ['Airport', 'Gulistan'],
  ['Airport', 'Motijheel'],
  ['Airport', 'Farmgate'],
  ['Gabtoli', 'Jatrabari'],
  ['Gabtoli', 'Gulistan'],
  ['Gabtoli', 'Motijheel'],
  ['Dhanmondi 27', 'Banani'],
  ['Dhanmondi 27', 'Motijheel'],
  ['Dhanmondi 27', 'Gulistan'],
  ['Dhanmondi 27', 'Uttara (House Building)'],
  ['Mirpur 10', 'Farmgate'],
  ['Farmgate', 'Gulistan'],
  ['Farmgate', 'Motijheel'],
  ['Jatrabari', 'Gulistan'],
  ['Mohammadpur', 'Motijheel'],
  ['Mohammadpur', 'Gulistan'],
  ['Mirpur 1', 'Gulistan'],
  ['Mirpur 1', 'Motijheel'],
  ['Mirpur 12', 'Motijheel'],
  ['Abdullahpur', 'Motijheel'],
  ['Banani', 'Motijheel'],
  ['Banani', 'Gulistan'],
  ['Mohakhali', 'Gulistan'],
  ['Mohakhali', 'Motijheel'],
  ['Merul Badda', 'Gulistan'],
  ['Notun Bazar', 'Motijheel'],
  ['Bashundhara', 'Motijheel'],
  ['Kuril Bishwa Road', 'Motijheel'],
  ['Rampura', 'Gulistan'],
  ['New Market', 'Mirpur 10'],
  ['Azimpur', 'Mirpur 10'],
  ['Kamalapur', 'Mirpur 10'],
  ['Savar', 'Gulistan'],
  ['Chashara', 'Gulistan'],
  ['Mirpur 10', 'Uttara (House Building)'],
  ['Mirpur 10', 'Banani'],
  ['Farmgate', 'Banani'],
  ['Farmgate', 'Uttara (House Building)'],
  ['Jatrabari', 'Mirpur 10'],
  ['Demra Staff Quarter', 'Gulistan'], /* direct bus is Pink (women-only) */
  ['Bosila', 'Gulistan'],
  ['Pallabi', 'Motijheel'],
  ['Khilkhet', 'Motijheel'],
];

/* Short, search-friendly slugs / English labels where the stop key is long. */
const SLUG_OVERRIDE = { 'Uttara (House Building)': 'uttara' };
const EN_OVERRIDE = { 'Uttara (House Building)': 'Uttara' };

/* ---- load js/data.js exactly as the browser does (plain var globals) ---- */
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'data.js'), 'utf8'), ctx, { filename: 'js/data.js' });
const { STOP_BN, BUSES, RATE, MIN_FARE, STOP_COORDS, GAP_KM, FAR_ZONE } = ctx;
if (!Array.isArray(BUSES) || !BUSES.length) throw new Error('js/data.js: BUSES not loaded');

const ALL_STOPS = new Set();
BUSES.forEach((b) => b[2].forEach((s) => ALL_STOPS.add(s)));

/* ---- helpers mirroring js/app.js ---- */
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bnNum = (n) => String(n).replace(/[0-9]/g, (d) => BN_DIGITS[+d]);
const bnStop = (s) => STOP_BN[s] || s;
const taka = (n) => '৳' + bnNum(n);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const meta = (b) => b[3] || {};
const statusRank = (b) => { const st = meta(b).status; return st === 'superseded' ? 2 : (st === 'uncertain' ? 1 : 0); };

function stopDistKm(a, b) {
  const A = STOP_COORDS[a], B = STOP_COORDS[b];
  if (!A || !B) return null;
  const p1 = A[0] * Math.PI / 180, p2 = B[0] * Math.PI / 180;
  const dp = (B[0] - A[0]) * Math.PI / 180, dl = (B[1] - A[1]) * Math.PI / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
function gapKm(a, b) {
  const g = GAP_KM[a + '|' + b] || GAP_KM[b + '|' + a];
  if (g) return g;
  const d = stopDistKm(a, b);
  if (d !== null) return Math.max(0.35, d * 1.3);
  if (FAR_ZONE[a] || FAR_ZONE[b]) return 2.5;
  return 0.82;
}
/* sparse/partial auto-marking, same as js/app.js */
BUSES.forEach((b) => {
  const m = b[3] || (b[3] = {});
  if (m.partial || m.flat) return;
  let sparse = false;
  for (let k = 0; k < b[2].length - 1; k++) {
    const d = stopDistKm(b[2][k], b[2][k + 1]);
    if (d !== null && d > 2.6 && !GAP_KM[b[2][k] + '|' + b[2][k + 1]] && !GAP_KM[b[2][k + 1] + '|' + b[2][k]]) sparse = true;
  }
  if (b[2].length <= 7 && m.km && m.km >= 9) sparse = true;
  if (sparse) m.partial = 1;
});
/* estimate()/fareLabel()/fareSub()/fmtTime() copied from js/app.js so the
   static pages can never disagree with the app search results. */
function estimate(intervals, bus, seg) {
  const m = bus ? meta(bus) : {};
  let km;
  if (seg && seg.length > 1 && !(bus[2].length === 2 && m.km)) {
    km = 0;
    for (let k = 0; k < seg.length - 1; k++) km += gapKm(seg[k], seg[k + 1]);
    if (m.km && bus[2].length > 1) {
      const scaled = m.km * intervals / (bus[2].length - 1);
      km = m.partial ? Math.max(km, scaled) : (km + scaled) / 2;
    }
  } else if (m.km && bus[2].length > 1) {
    km = m.km * intervals / (bus[2].length - 1);
  } else {
    km = intervals * 0.82;
  }
  let fare, student;
  if (m.flat) { fare = m.flat; student = m.flatStudent || null; }
  else if (m.fareSort) { fare = m.fareSort; student = null; }
  else if (m.ac) { fare = Math.max(25, Math.round(km * 6)); student = null; }
  else if (m.inter) { fare = Math.max(10, Math.round(km * 2.40)); student = null; }
  else if (m.minibus) { fare = Math.max(10, Math.round(km * 2.60)); student = Math.max(10, Math.round(fare / 2)); }
  else { fare = Math.max(MIN_FARE, Math.round(km * RATE)); student = Math.max(10, Math.round(fare / 2)); }
  if (m.women || m.fareUncertain) student = null;
  let lo, hi;
  if (m.expressway) { lo = Math.round(km * 1.8 + 5); hi = Math.round(km * 2.8 + 10); }
  else { lo = Math.round(km * 3 + 5); hi = Math.round(km * 5 + 12); }
  if (m.partial) { lo = Math.round(lo * 0.9); hi = Math.round(hi * 1.25); }
  let fareLo = fare, fareHi = fare;
  if (m.women) { fareLo = Math.max(10, Math.round(fare * 0.9)); fareHi = Math.max(fareLo + 5, Math.round(fare * 1.6)); }
  else if (m.ac && !m.flat) { fareLo = fare; fareHi = Math.round(fare * 1.4); }
  else if (m.expressway || m.fareUncertain) { fareLo = Math.max(10, Math.round(fare * 0.8)); fareHi = Math.round(fare * 1.5); }
  else if (m.partial) { fareLo = Math.max(10, Math.round(fare * 0.8)); fareHi = Math.round(fare * 1.35); }
  return { km, fare, fareLo, fareHi, student, lo, hi };
}
function fareLabel(est, bus) {
  const m = bus ? meta(bus) : {};
  if (m.fareText) return 'প্রায় ' + m.fareText;
  if (m.flat) return 'প্রায় ' + taka(m.flat);
  if (est.fareHi > est.fareLo) return taka(est.fareLo) + '–' + bnNum(est.fareHi);
  return 'প্রায় ' + taka(est.fare);
}
function fareSub(bus) {
  const m = bus ? meta(bus) : {};
  if (m.women) return 'পিংক ভাড়া নিশ্চিত নয় — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if (m.fareUncertain || m.expressway) return 'ভাড়া চার্ট অনুযায়ী — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if (m.ac) return 'এসি ভাড়া অপারেটর ঠিক করে — শুধু ধারণা, উঠে জিজ্ঞেস করুন';
  if (m.flat) return 'একদর বলে জানা যায় — শুধু ধারণা';
  if (m.fareText) return 'ভাড়া সূত্রভেদে আলাদা — শুধু ধারণা';
  if (m.partial) return 'শুধু প্রধান স্টপেজ জানা — ভাড়া শুধু ধারণা';
  if (m.inter) return 'আন্তঃজেলা হার — ভাড়া শুধু ধারণা';
  return 'ভাড়া আনুমানিক — শুধু ধারণা';
}
function fmtTime(lo, hi) {
  const f = (m) => m >= 60 ? bnNum(Math.floor(m / 60)) + ' ঘণ্টা' + (m % 60 ? ' ' + bnNum(m % 60) + ' মিনিট' : '') : bnNum(m) + ' মিনিট';
  return f(lo) + ' – ' + f(hi);
}
const segOf = (bus, i, j) => (i < j ? bus[2].slice(i, j + 1) : bus[2].slice(j, i + 1).reverse());

/* ---- pair model ---- */
const slugify = (s) => (SLUG_OVERRIDE[s] || s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const enName = (s) => EN_OVERRIDE[s] || s;

function directBuses(from, to) {
  const out = [];
  BUSES.forEach((b, idx) => {
    const i = b[2].indexOf(from), j = b[2].indexOf(to);
    if (i > -1 && j > -1 && i !== j) {
      const intervals = Math.abs(j - i);
      out.push({ bus: b, idx, i, j, intervals, seg: segOf(b, i, j), est: estimate(intervals, b, segOf(b, i, j)) });
    }
  });
  out.sort((a, b) => statusRank(a.bus) - statusRank(b.bus) || a.est.fare - b.est.fare || a.est.lo - b.est.lo);
  return out;
}

const pages = PAIRS.map(([from, to]) => {
  if (!ALL_STOPS.has(from)) throw new Error('Unknown from-stop in PAIRS: ' + from);
  if (!ALL_STOPS.has(to)) throw new Error('Unknown to-stop in PAIRS: ' + to);
  const results = directBuses(from, to);
  if (!results.length) throw new Error(`No direct bus in data for ${from} -> ${to}; refusing to generate a page`);
  const general = results.filter((r) => !meta(r.bus).women);
  const pink = results.filter((r) => meta(r.bus).women);
  /* Fare/time summary from the buses a general passenger can actually take:
     non-superseded, non-AC first (AC fares are operator-set and would blow
     up the range); Pink-only pairs summarise the Pink fare. Per-bus cards
     below still show every bus with its own fare. */
  const live = general.filter((r) => meta(r.bus).status !== 'superseded');
  const liveNonAc = live.filter((r) => !meta(r.bus).ac);
  const basis = liveNonAc.length ? liveNonAc
    : (live.length ? live : (general.length ? general : pink));
  const fareLo = Math.min(...basis.map((r) => r.est.fareLo));
  const fareHi = Math.max(...basis.map((r) => r.est.fareHi));
  const students = basis.map((r) => r.est.student).filter(Boolean);
  const slug = slugify(from) + '-to-' + slugify(to);
  return {
    from, to, slug, results, general, pink, basis,
    fromBn: bnStop(from), toBn: bnStop(to),
    fromEn: enName(from), toEn: enName(to),
    url: `${BASE}/route/${slug}/`,
    fareLo, fareHi,
    fareRange: fareHi > fareLo ? `${taka(fareLo)}–${bnNum(fareHi)}` : `প্রায় ${taka(fareLo)}`,
    studentRange: students.length
      ? (Math.max(...students) > Math.min(...students)
        ? `${taka(Math.min(...students))}–${bnNum(Math.max(...students))}` : `প্রায় ${taka(students[0])}`)
      : null,
    timeRange: fmtTime(Math.min(...basis.map((r) => r.est.lo)), Math.max(...basis.map((r) => r.est.hi))),
    deepLink: `/?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}#searchCard`,
  };
});
const bySlug = new Map(pages.map((p) => [p.slug, p]));
if (bySlug.size !== pages.length) throw new Error('Duplicate route slug generated');

/* ---- shared page chrome (cream default theme, inline CSS: fast + crawlable) ---- */
const CSS = `
:root{--bg:#fff6e6;--card:#fffdf7;--ink:#4a1a10;--muted:#7c5a4a;--accent:#ee4a12;--accent-d:#c93a0d;
--maroon:#8e1f2f;--teal:#087f78;--amber:#e99a00;--line:#f0d9bd;--pink:#d6336c;--pink-d:#a61e4d;
--pink-soft:#ffeef5;--pink-line:#eda4c0;--shadow:0 8px 26px rgba(146,64,14,.12)}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);
font-family:"Hind Siliguri","Noto Sans Bengali","Baloo Da 2","Vrinda","Nirmala UI",system-ui,sans-serif;line-height:1.65}
.wrap{max-width:860px;margin:0 auto;padding:0 16px 56px}
a{color:var(--accent-d)}
.topbar{border-bottom:4px solid;border-image:repeating-linear-gradient(90deg,#8e1f2f 0 34px,#ee4a12 34px 68px,#e99a00 68px 102px,#087f78 102px 136px) 4;
background:linear-gradient(180deg,#fffaf0,var(--bg))}
.topbar .wrap{padding-top:14px;padding-bottom:14px;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;justify-content:space-between}
.brand{font-family:"Baloo Da 2","Hind Siliguri",sans-serif;font-weight:800;font-size:22px;color:var(--maroon);text-decoration:none}
.brand span{color:var(--accent);font-size:16px}
.pink-legend{font-size:14px;color:var(--pink-d);font-weight:600}
.crumbs{font-size:14px;color:var(--muted);margin:18px 0 6px}
.crumbs a{color:var(--muted)}
h1{font-family:"Baloo Da 2","Hind Siliguri",sans-serif;font-size:clamp(28px,6vw,42px);line-height:1.25;margin:6px 0 4px;color:#571c0e}
.en-sub{color:var(--muted);margin:0 0 14px;font-size:15px}
.lead{font-size:17px;margin:0 0 16px}
.summary{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}
.summary div{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:10px 16px;box-shadow:var(--shadow)}
.summary b{display:block;font-size:19px;color:var(--accent-d);line-height:1.3}
.summary small{color:var(--muted)}
.cta{display:inline-block;background:linear-gradient(180deg,#f65a1d,#e83e0c);color:#fff;font-weight:700;
text-decoration:none;padding:12px 22px;border-radius:999px;box-shadow:var(--shadow);margin:0 10px 22px 0}
.cta.alt{background:var(--card);color:var(--accent-d);border:1.5px solid var(--accent)}
h2{font-family:"Baloo Da 2","Hind Siliguri",sans-serif;font-size:24px;margin:30px 0 10px;color:#571c0e}
.group-note{color:var(--pink-d);background:var(--pink-soft);border:1px solid var(--pink-line);
border-radius:14px;padding:10px 14px;margin:0 0 14px}
.pink-alert{color:var(--pink-d);background:var(--pink-soft);border:1.5px solid var(--pink);
border-radius:14px;padding:12px 16px;margin:0 0 16px}
ol.buses{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.bus{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px 18px;box-shadow:var(--shadow)}
.bus.women-card{border-color:var(--pink-line);background:linear-gradient(180deg,var(--pink-soft),var(--card) 55%)}
.women-banner{background:linear-gradient(90deg,#b51e56,#e64980);color:#fff;border-radius:12px;
padding:8px 12px;font-weight:700;margin:0 0 12px}
.women-banner small{display:block;font-weight:500}
.bus-top{display:flex;justify-content:space-between;gap:14px;align-items:flex-start}
.bus-name{font-weight:700;font-size:19px;line-height:1.4}
.bus-en{color:var(--muted);font-size:14px}
.badge{display:inline-block;font-size:12.5px;font-weight:600;border:1px solid var(--line);
border-radius:999px;padding:1px 9px;margin:4px 4px 0 0;color:var(--muted);background:#fffaf0}
.badge.women{color:#fff;background:var(--pink);border-color:var(--pink)}
.badge.warn-badge{color:var(--maroon);border-color:var(--amber);background:#fff0cf}
.fare{text-align:right;flex:none}
.fare b{font-size:21px;color:var(--accent-d);display:block;line-height:1.3}
.fare small{color:var(--muted);font-size:12.5px;display:block;max-width:190px}
.route-line{margin:10px 0 2px;font-size:16.5px}
.route-line .arrow{color:var(--accent);font-weight:800}
.via{color:var(--muted);margin:2px 0 8px;font-size:14.5px}
.meta{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14.5px;color:var(--muted);margin:0 0 8px}
.meta b{color:var(--ink)}
.step{background:#fffaf0;border:1px dashed var(--line);border-radius:12px;padding:9px 13px;margin:0 0 8px;font-size:15px}
.warn{background:#fff0cf;border:1px solid var(--amber);border-radius:12px;padding:9px 13px;margin:0 0 8px;font-size:14.5px}
.note{color:var(--muted);font-size:14.5px;margin:0 0 8px}
details{font-size:14.5px;color:var(--muted)}
details summary{cursor:pointer;font-weight:600;color:var(--accent-d)}
details p{margin:6px 0 2px}
.faq details{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 16px;margin:0 0 10px;color:var(--ink)}
.faq summary{font-weight:700;color:var(--ink);font-size:16px}
.related{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:9px}
.related a{display:inline-block;background:var(--card);border:1px solid var(--line);border-radius:999px;
padding:7px 15px;text-decoration:none;font-weight:600;box-shadow:var(--shadow)}
footer{border-top:1px solid var(--line);margin-top:38px;padding-top:18px;color:var(--muted);font-size:14.5px}
.zc-brand{margin-top:24px;padding-top:18px;border-top:1px dashed var(--line);text-align:center}
.zc-brand .zc-main{display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-size:16px;font-weight:600;line-height:1.4;padding:6px 4px}
.zc-brand .zc-main svg{flex:none;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.zc-brand .zc-main b{font-weight:800}
.zc-brand .zc-main:hover span{text-decoration:underline}
.zc-products{margin:8px 0 0;font-size:13.5px;color:var(--muted);line-height:1.9}
.zc-products span{font-weight:700}
.zc-brand .zc-products a{color:var(--muted);font-weight:600;text-decoration:none;white-space:nowrap}
.zc-brand .zc-products a:hover{color:var(--ink);text-decoration:underline}
.zc-brand .zc-explore{display:inline-flex;align-items:center;gap:5px;margin-left:14px;vertical-align:middle;color:var(--ink);font-size:14px;font-weight:700;text-decoration:none;border:1.5px solid var(--line);border-radius:999px;padding:7px 14px;background:var(--card)}
.zc-brand .zc-explore:hover{border-color:var(--ink);text-decoration:underline}
@media(max-width:560px){.zc-brand .zc-explore{margin:10px 0 0}}
.hub-group{margin:0 0 8px}
.hub-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.hub-list a{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--card);
border:1px solid var(--line);border-radius:16px;padding:12px 16px;text-decoration:none;color:var(--ink);box-shadow:var(--shadow)}
.hub-list small{color:var(--muted)}
@media(max-width:560px){.bus-top{flex-direction:column}.fare{text-align:left}.fare small{max-width:none}}
`;

function head({ title, description, keywords, url }) {
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fff6e6">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="bn_BD">
<meta property="og:site_name" content="বাসবন্ধু (BusBondhu)">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/assets/theme-cream-bus-hero.webp">
<meta property="og:image:alt" content="বাসবন্ধু (BusBondhu) — ঢাকার সিটি বাস ও শহরের ছবি">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${BASE}/assets/theme-cream-bus-hero.webp">
<link rel="icon" type="image/webp" href="/assets/favicon.webp" title="বাসবন্ধু (BusBondhu)">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/assets/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@600;700;800&family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style>`;
}

const TOPBAR = `<header class="topbar"><div class="wrap">
<a class="brand" href="/">বাসবন্ধু <span>BusBondhu</span></a>
<span class="pink-legend">♀ গোলাপি বাস মানেই শুধু নারীদের জন্য</span>
</div></header>`;

function footer(page) {
  const reportText = [
    'বাসবন্ধু (BusBondhu) — ভুল রিপোর্ট',
    page ? `কোথা থেকে → কোথায়: ${page.fromBn} → ${page.toBn}` : 'পেজ: জনপ্রিয় রুটের তালিকা',
    'বিস্তারিত: (কোন বাস/রুটে ভুল, লিখে দিন)',
    'পেজ: ' + (page ? page.url : BASE + '/route/'),
  ].join('\n');
  const mailto = 'mailto:' + REPORT_EMAIL
    + '?subject=' + encodeURIComponent('বাসবন্ধু: ভুল রিপোর্ট')
    + '&body=' + encodeURIComponent(reportText);
  return `<footer>
<p><b>তথ্যের নোট:</b> ঢাকার বাসের কোনো একক অফিসিয়াল তালিকা প্রকাশ্যে নেই — এই তথ্য পরিচিত ওয়েবসাইট ও সংবাদ প্রতিবেদন মিলিয়ে সাজানো, <b>best-effort</b> গাইড। রুট বদলাতে পারে, তাই <b>ওঠার আগে জিজ্ঞেস করে নিন</b>। ভাড়া গেজেটের হার অনুযায়ী <b>আনুমানিক — শুধু ধারণা</b>; আসল ভাড়া বাসে উঠে নিশ্চিত করুন। সর্বনিম্ন ভাড়া সবার জন্য ${taka(10)}, ছাত্রদের জন্যও।</p>
<p>কোনো তথ্য ভুল মনে হচ্ছে? <a href="${esc(mailto)}">⚑ ভুল জানান</a> — ঠিক করে দেওয়া হবে।</p>
<p><a href="/">বাসবন্ধু হোম — বাস খুঁজুন</a> · <a href="/route/">জনপ্রিয় রুটের বাস</a> · <a href="/#fareSec">ভাড়ার হিসাব</a> · <a href="/#allBuses">সব বাসের তালিকা</a></p>
<p><b>বাসবন্ধু</b> (BusBondhu) — ঢাকায় নতুন? বাসবন্ধু পথ দেখাবে।</p>
<div class="zc-brand">
    <a class="zc-main" href="https://zeroconflict.tech" target="_blank" rel="noopener" aria-label="Zero Conflict — zeroconflict.tech"><svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="#111111"/><path d="M8.5 7.5h15v3.4L14.4 21h9.1v3.5h-15v-3.4l9.1-10.1H8.5z" fill="#ffffff"/></svg><span><b>Zero Conflict</b>-এর একটি প্রোডাক্ট</span></a> <a class="zc-explore" href="https://zerostudio.tech" target="_blank" rel="noopener">Explore our more products <span aria-hidden="true">→</span></a>
    <p class="zc-products"><span>আমাদের অন্য প্রোডাক্ট:</span> <a href="https://techunlock.tech" target="_blank" rel="noopener">TechUnlock</a> · <a href="https://bazardam.zerostudio.tech" target="_blank" rel="noopener">BazarDam</a> · <a href="https://pcbuilder.zerostudio.tech" target="_blank" rel="noopener">PC Builder</a> · <a href="https://researchdesk.zerostudio.tech" target="_blank" rel="noopener">ResearchDesk</a></p>
  </div>
</footer>
<script>if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){});});}</script>
</body>
</html>
`;
}

function badges(b) {
  const m = meta(b);
  let h = '';
  if (m.women) h += '<span class="badge women">♀ শুধু নারীদের জন্য</span>';
  if (m.inter) h += '<span class="badge">আন্তঃজেলা রুট</span>';
  if (m.ac) h += '<span class="badge">এসি বাস</span>';
  if (m.franchise) h += '<span class="badge">নতুন ফ্র্যাঞ্চাইজি রুট</span>';
  if (m.partial) h += '<span class="badge">শুধু প্রধান স্টপেজ দেওয়া</span>';
  if (m.warn) h += '<span class="badge warn-badge">তথ্যে মতভেদ আছে</span>';
  if (m.status === 'superseded') h += '<span class="badge warn-badge">পুরনো রুট — ফ্র্যাঞ্চাইজিতে বদলে গেছে</span>';
  else if (m.status === 'uncertain' && !m.warn) h += '<span class="badge">অবস্থা অনিশ্চিত</span>';
  return h;
}

function busCard(r, page) {
  const b = r.bus, m = meta(b), est = r.est;
  const mid = r.seg.slice(1, -1).map(bnStop);
  const via = mid.length
    ? 'মাঝে: ' + mid.slice(0, 4).join(', ') + (mid.length > 4 ? ` … আরও ${bnNum(mid.length - 4)}টি স্টপেজ` : '')
    : 'পরের স্টপেজেই নামতে পারবেন';
  const studentTxt = est.student
    ? `<span>ছাত্র (ধারণা): <b>প্রায় ${taka(est.student)}</b></span>`
    : (m.ac && !m.flat ? '<span>এসি বাসে ছাত্র ছাড় নেই</span>'
      : (m.inter ? '<span>আন্তঃজেলা রুটে ছাত্র ছাড় নেই</span>'
        : (m.women ? '<span>ছাত্র ছাড় নিশ্চিত নয়</span>' : '')));
  const segList = r.seg.map((s, k) =>
    (k === 0 || k === r.seg.length - 1) ? `<b>${esc(bnStop(s))}</b>` : esc(bnStop(s))).join(' → ');
  return `<li class="bus${m.women ? ' women-card' : ''}">
${m.women ? '<p class="women-banner">♀ শুধু নারীদের জন্য<small>পিংক বাস — পুরুষ যাত্রী উঠতে পারবেন না · প্রতি রুটে বাস মাত্র একটি, অপেক্ষা বেশি হতে পারে</small></p>' : ''}
<div class="bus-top"><div><div class="bus-name">${esc(b[0])}</div><div class="bus-en">${esc(b[1])}</div>${badges(b)}</div>
<div class="fare"><b>${esc(fareLabel(est, b))}</b><small>${esc(fareSub(b))}</small></div></div>
<p class="route-line"><b>${esc(page.fromBn)}</b> <span class="arrow">→</span> <b>${esc(page.toBn)}</b></p>
<p class="via">${esc(via)}</p>
<p class="meta"><span>স্টপেজ: <b>${bnNum(r.intervals)}টি</b></span><span>সময় (আনুমানিক): <b>${esc(fmtTime(est.lo, est.hi))}</b></span>${studentTxt}</p>
<p class="step"><b>উঠবেন:</b> ${esc(page.fromBn)} স্টপেজ থেকে <b>${esc(b[0])}</b> বাসে · <b>নামবেন:</b> ${esc(page.toBn)} এলে।${m.women ? ' <b>শুধু নারী যাত্রীরা উঠতে পারবেন।</b>' : ''}</p>
${m.status === 'superseded' ? `<p class="warn">এই পুরনো রুটটি ফ্র্যাঞ্চাইজি রুটে বদলে গেছে বলে জানা যায় — এখন <b>${esc(m.supersededBy)}</b> চলার কথা। পুরনো নামের বাস নাও পেতে পারেন, ওঠার আগে জিজ্ঞেস করে নিন।</p>` : ''}
${m.warn ? `<p class="warn">${esc(m.warn)}</p>` : ''}
${m.fareUncertain ? '<p class="warn">এলিভেটেড এক্সপ্রেসওয়ে দিয়ে যায়। ভাড়া অপারেটর/চার্ট অনুযায়ী — ওঠার আগে জিজ্ঞেস করে নিন।</p>' : ''}
${m.note && (m.women || m.ac || m.franchise || m.expressway) ? `<p class="note">${esc(m.note)}</p>` : ''}
<details><summary>এই বাসে ${esc(page.fromBn)} থেকে ${esc(page.toBn)} পর্যন্ত স্টপেজগুলো</summary><p>${segList}</p></details>
</li>`;
}

function relatedPages(page) {
  const rel = [];
  const push = (p) => { if (p && p.slug !== page.slug && !rel.includes(p)) rel.push(p); };
  push(bySlug.get(slugify(page.to) + '-to-' + slugify(page.from))); /* reverse first */
  pages.filter((p) => p.from === page.from).forEach(push);
  pages.filter((p) => p.to === page.to).forEach(push);
  pages.filter((p) => p.to === page.from).forEach(push);
  return rel.slice(0, 8);
}

function routePage(page) {
  const { fromBn, toBn, results, general, pink } = page;
  const title = `${fromBn} থেকে ${toBn} যাওয়ার বাস — কোন বাস, ভাড়া কত | বাসবন্ধু`;
  const nameList = (general.length ? general : pink).slice(0, 4).map((r) => r.bus[0]).join(', ');
  const description = `${fromBn} থেকে ${toBn} সরাসরি ${bnNum(results.length)}টি বাস: ${nameList}${results.length > 4 ? ' ইত্যাদি' : ''}। কোথা থেকে উঠবেন, কোথায় নামবেন, আনুমানিক ভাড়া ${page.fareRange} (শুধু ধারণা, সর্বনিম্ন ${taka(10)})।${pink.length ? ' পিংক বাস শুধু নারীদের জন্য।' : ''} বাসবন্ধু — ঢাকার বাস গাইড।`;
  const keywords = [
    `${fromBn} থেকে ${toBn} বাস`, `${fromBn} ${toBn} বাস রুট`, `${page.fromEn} to ${page.toEn} bus`,
    `${page.fromEn} ${page.toEn} bus route`, 'ঢাকার বাস', 'বাস ভাড়া', 'Dhaka bus route',
    ...(pink.length ? ['পিংক বাস', 'Pink bus', 'নারীদের বাস'] : []),
    'বাসবন্ধু', 'BusBondhu',
  ].join(', ');

  const faqs = [
    {
      q: `${fromBn} থেকে ${toBn} কোন বাস যাবে?`,
      a: general.length
        ? `${fromBn} থেকে ${toBn} সরাসরি সবার জন্য ${bnNum(general.length)}টি বাস আছে: ${general.map((r) => r.bus[0]).join(', ')}।`
          + (pink.length ? ` এছাড়া শুধু নারী যাত্রীদের জন্য পিংক বাস আছে: ${pink.map((r) => r.bus[0]).join(', ')} — পুরুষ যাত্রীরা পিংক বাসে উঠতে পারবেন না।` : '')
        : `${fromBn} থেকে ${toBn} সরাসরি বাস শুধু পিংক বাসই আছে: ${pink.map((r) => r.bus[0]).join(', ')} — এটি শুধু নারী যাত্রীদের জন্য, পুরুষ যাত্রীরা উঠতে পারবেন না। পুরুষ যাত্রীদের বাস বদলে যেতে হবে; বাসবন্ধু অ্যাপে খুঁজলে বদলের পরিকল্পনা পাবেন।`,
    },
    {
      q: `${fromBn} থেকে ${toBn} বাস ভাড়া কত?`,
      a: `আনুমানিক ভাড়া ${page.fareRange} — এটি শুধু ধারণা, আসল ভাড়া বাসে উঠে নিশ্চিত করুন। সর্বনিম্ন ভাড়া সবার জন্য ${taka(10)}`
        + (page.studentRange ? `, ছাত্রদের আনুমানিক ${page.studentRange} (ছাত্র হলেও সর্বনিম্ন ${taka(10)})` : '')
        + '। এসি, পিংক ও আন্তঃজেলা বাসের ভাড়া আলাদা হতে পারে।',
    },
    {
      q: `${fromBn} থেকে ${toBn} যেতে কোথা থেকে উঠব, কোথায় নামব?`,
      a: `${fromBn} স্টপেজ থেকে বাসে উঠে ${toBn} স্টপেজে নামবেন। আনুমানিক সময় ${page.timeRange} (যানজটে বেশি লাগতে পারে)। নামার স্টপেজ আসার একটু আগে হেলপারকে বলুন “ভাই, নামব”।`,
    },
  ];
  if (pink.length) faqs.push({
    q: `${fromBn} থেকে ${toBn} পিংক বাসে কারা উঠতে পারবেন?`,
    a: `পিংক বাস শুধু নারী যাত্রীদের জন্য — পুরুষ যাত্রীরা উঠতে পারবেন না। চালক ও কন্ডাক্টরও নারী, আর প্রতি রুটে বাস মাত্র একটি বলে অপেক্ষা বেশি হতে পারে। এই রুটে পিংক বাস: ${pink.map((r) => r.bus[0]).join(', ')}।`,
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': page.url + '#webpage', url: page.url,
        name: title, description, inLanguage: 'bn',
        isPartOf: { '@id': BASE + '/#website' },
        breadcrumb: { '@id': page.url + '#breadcrumb' },
      },
      {
        '@type': 'BreadcrumbList', '@id': page.url + '#breadcrumb',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'বাসবন্ধু', item: BASE + '/' },
          { '@type': 'ListItem', position: 2, name: 'জনপ্রিয় রুটের বাস', item: BASE + '/route/' },
          { '@type': 'ListItem', position: 3, name: `${fromBn} থেকে ${toBn}`, item: page.url },
        ],
      },
      {
        '@type': 'FAQPage', '@id': page.url + '#faq',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question', name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };

  const reverse = bySlug.get(slugify(page.to) + '-to-' + slugify(page.from));
  const related = relatedPages(page);

  return `${head({ title, description, keywords, url: page.url })}
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
${TOPBAR}
<main class="wrap">
<nav class="crumbs" aria-label="breadcrumb"><a href="/">বাসবন্ধু</a> › <a href="/route/">জনপ্রিয় রুটের বাস</a> › ${esc(fromBn)} থেকে ${esc(toBn)}</nav>
<h1>${esc(fromBn)} থেকে ${esc(toBn)} যাওয়ার বাস</h1>
<p class="en-sub">${esc(page.fromEn)} to ${esc(page.toEn)} bus — direct buses, boarding &amp; alighting stops, fare expectation</p>
<p class="lead">${esc(fromBn)} থেকে ${esc(toBn)} সরাসরি <b>${bnNum(results.length)}টি বাস</b> আছে${general.length ? ` — সবার জন্য <b>${bnNum(general.length)}টি</b>` : ''}${pink.length ? `${general.length ? ' আর' : ' —'} <b>শুধু নারীদের পিংক ${bnNum(pink.length)}টি</b>` : ''}। ${esc(fromBn)} স্টপেজ থেকে উঠে ${esc(toBn)} স্টপেজে নামবেন। ভাড়া বাসভেদে <b>আনুমানিক ${esc(page.fareRange)}</b> (শুধু ধারণা, সর্বনিম্ন ${taka(10)})${page.studentRange ? `, ছাত্রদের আনুমানিক ${esc(page.studentRange)}` : ''}।</p>
<div class="summary">
<div><b>${bnNum(results.length)}টি</b><small>সরাসরি বাস${pink.length ? ` (পিংক ${bnNum(pink.length)}টি)` : ''}</small></div>
<div><b>${esc(page.fareRange)}</b><small>আনুমানিক ভাড়া — শুধু ধারণা</small></div>
<div><b>${esc(page.timeRange)}</b><small>আনুমানিক সময়</small></div>
${page.studentRange ? `<div><b>${esc(page.studentRange)}</b><small>ছাত্র ভাড়া (ধারণা, সর্বনিম্ন ${taka(10)})</small></div>` : ''}
</div>
<a class="cta" href="${esc(page.deepLink)}">অ্যাপে এই রুট খুঁজুন — ম্যাপসহ</a>
${reverse ? `<a class="cta alt" href="/route/${reverse.slug}/">উল্টো দিক: ${esc(toBn)} থেকে ${esc(fromBn)}</a>` : `<a class="cta alt" href="/?from=${encodeURIComponent(page.to)}&amp;to=${encodeURIComponent(page.from)}#searchCard">উল্টো দিক অ্যাপে খুঁজুন</a>`}
${!general.length && pink.length ? '<p class="pink-alert"><b>খেয়াল করুন:</b> এই রুটে সরাসরি বাস শুধু <b>পিংক বাসই</b> আছে — সেটি <b>শুধু নারী যাত্রীদের জন্য</b>, পুরুষ যাত্রীরা উঠতে পারবেন না। পুরুষ যাত্রীদের জন্য অ্যাপে বাস বদলে যাওয়ার পরিকল্পনা দেখুন।</p>' : ''}
${general.length ? `<h2>সবার জন্য বাস (${bnNum(general.length)}টি)</h2>
<ol class="buses">
${general.map((r) => busCard(r, page)).join('\n')}
</ol>` : ''}
${pink.length ? `<h2>♀ শুধু নারীদের পিংক বাস (${bnNum(pink.length)}টি)</h2>
<p class="group-note">এই বাসগুলোতে <b>শুধু নারী যাত্রীরা</b> উঠতে পারবেন — পুরুষ যাত্রীরা উঠতে পারবেন না। চালক ও কন্ডাক্টরও নারী, আর প্রতি রুটে বাস মাত্র একটি বলে অপেক্ষা বেশি হতে পারে।</p>
<ol class="buses">
${pink.map((r) => busCard(r, page)).join('\n')}
</ol>` : ''}
<h2>ভাড়া নিয়ে যা জানা দরকার</h2>
<p>এই পেজের সব ভাড়া <b>আনুমানিক — শুধু ধারণা</b>, গেজেটের হার (সিটি বাস ৳২.৭০/কিমি) ধরে হিসাব করা। সর্বনিম্ন ভাড়া সবার জন্য <b>${taka(10)}</b>, ছাত্রদের জন্যও — ছাত্র ভাড়া সাধারণত অর্ধেকের কাছাকাছি হলেও ${taka(10)}-এর কম নয়। এসি বাসের ভাড়া অপারেটর ঠিক করে, পিংক বাসের বর্তমান ভাড়া নিশ্চিত নয়, আর আন্তঃজেলা রুটে ছাত্র ছাড় নেই। বাসে উঠে কন্ডাক্টরের কাছে ভাড়া নিশ্চিত করে নিন।</p>
<h2>সাধারণ প্রশ্ন</h2>
<div class="faq">
${faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
</div>
<h2>সম্পর্কিত রুট</h2>
<ul class="related">
${related.map((p) => `<li><a href="/route/${p.slug}/">${esc(p.fromBn)} থেকে ${esc(p.toBn)}</a></li>`).join('\n')}
<li><a href="/route/">সব জনপ্রিয় রুট</a></li>
<li><a href="/">বাসবন্ধু হোম</a></li>
</ul>
</main>
${footer(page)}`;
}

function hubPage() {
  const title = 'জনপ্রিয় রুটের বাস — কোন বাস যাবে, ভাড়া কত | বাসবন্ধু';
  const description = `ঢাকার জনপ্রিয় ${bnNum(pages.length)}টি রুটের সরাসরি বাসের তালিকা — মিরপুর ১০ থেকে গুলিস্তান, উত্তরা থেকে মতিঝিল, বিমানবন্দর থেকে গুলিস্তানসহ। কোথা থেকে উঠবেন, কোথায় নামবেন, আনুমানিক ভাড়া (শুধু ধারণা)। বাসবন্ধু — ঢাকার বাস গাইড।`;
  const keywords = 'ঢাকার বাস রুট, জনপ্রিয় বাস রুট, মিরপুর থেকে গুলিস্তান বাস, উত্তরা থেকে মতিঝিল বাস, Dhaka bus route, bus route Dhaka, বাসবন্ধু, BusBondhu';
  const url = BASE + '/route/';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage', '@id': url + '#webpage', url, name: title, description,
        inLanguage: 'bn', isPartOf: { '@id': BASE + '/#website' },
      },
      {
        '@type': 'ItemList', '@id': url + '#list', name: 'জনপ্রিয় রুটের বাস',
        itemListElement: pages.map((p, k) => ({
          '@type': 'ListItem', position: k + 1,
          name: `${p.fromBn} থেকে ${p.toBn} যাওয়ার বাস`, url: p.url,
        })),
      },
    ],
  };
  const groups = new Map();
  pages.forEach((p) => {
    if (!groups.has(p.from)) groups.set(p.from, []);
    groups.get(p.from).push(p);
  });
  const groupHtml = [...groups.entries()].map(([from, list]) => `<h2 class="hub-group">${esc(bnStop(from))} থেকে</h2>
<ul class="hub-list">
${list.map((p) => `<li><a href="/route/${p.slug}/"><span><b>${esc(p.fromBn)} → ${esc(p.toBn)}</b><br><small>${esc(p.fromEn)} to ${esc(p.toEn)} bus</small></span><small>সরাসরি ${bnNum(p.results.length)}টি বাস${p.pink.length ? ` · ♀ পিংক ${bnNum(p.pink.length)}টি` : ''}<br>আনুমানিক ভাড়া ${esc(p.fareRange)}</small></a></li>`).join('\n')}
</ul>`).join('\n');

  return `${head({ title, description, keywords, url })}
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
${TOPBAR}
<main class="wrap">
<nav class="crumbs" aria-label="breadcrumb"><a href="/">বাসবন্ধু</a> › জনপ্রিয় রুটের বাস</nav>
<h1>জনপ্রিয় রুটের বাস</h1>
<p class="en-sub">Popular Dhaka bus routes — direct buses, stops &amp; fare expectation</p>
<p class="lead">ঢাকায় সবচেয়ে বেশি খোঁজা <b>${bnNum(pages.length)}টি রুটের</b> সরাসরি বাসের তালিকা। প্রতিটি রুটে কোন বাস যাবে, কোথা থেকে উঠবেন, কোথায় নামবেন আর আনুমানিক ভাড়া কত লাগতে পারে — সব দেওয়া আছে। ভাড়া সবসময় <b>আনুমানিক, শুধু ধারণা</b> (সর্বনিম্ন ${taka(10)})। গোলাপি <b>পিংক বাস শুধু নারীদের জন্য</b>।</p>
<a class="cta" href="/#searchCard">অ্যাপে যেকোনো রুট খুঁজুন</a>
${groupHtml}
</main>
${footer(null)}`;
}

function sitemap() {
  const url = (loc, priority) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${url(BASE + '/', '1.0')}
${url(BASE + '/route/', '0.8')}
${pages.map((p) => url(p.url, '0.7')).join('\n')}
</urlset>
`;
}

/* ---- write output (route/ is fully generated; rebuild it from scratch) ---- */
const routeDir = path.join(ROOT, 'route');
fs.rmSync(routeDir, { recursive: true, force: true });
fs.mkdirSync(routeDir, { recursive: true });
fs.writeFileSync(path.join(routeDir, 'index.html'), hubPage());
for (const p of pages) {
  const dir = path.join(routeDir, p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), routePage(p));
}
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap());

console.log(`Generated ${pages.length} route pages + hub (route/index.html) + sitemap.xml (${pages.length + 2} URLs), lastmod ${TODAY}`);
pages.forEach((p) => console.log(
  `  /route/${p.slug}/  ${p.from} -> ${p.to}: ${p.results.length} direct`
  + ` (${p.general.length} general, ${p.pink.length} pink), fare ${p.fareRange}`));
