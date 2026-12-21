# Stop coordinates — audit & sources (2026-12-21)

All stop positions in `js/data.js` (`STOP_COORDS`) remain **approximate**
(UI label: অবস্থান আনুমানিক). Nothing here is survey-exact. Coordinates were
only changed/added when a public source named the place (terminal, metro
station, bus stand, bazaar, intersection) **and** the point made sense
against the stop's route neighbours. Building/runway/administrative
centroids were not used where a bus-stop/intersection point already existed.

Audit baseline: 285 route stops, 267 coordinate entries, 25 route stops
missing coordinates, 2 exact-duplicate pairs, several kilometre-scale
peripheral outliers (Chandra, Nandan Park, Fantasy Kingdom, Nobinagar).

Result: **17 improved, 19 added, 6 route stops still missing** (below),
279/285 route stops now have coordinates. 63 map pins, all with coordinates.

## Improved existing coordinates (old → new)

| Stop | Old | New | Source |
|---|---|---|---|
| Mirpur 10 | 23.8069,90.3687 | 23.8077,90.3684 | Mirpur 10 metro station — https://en.wikipedia.org/wiki/Mirpur_10_metro_station (23.8084,90.3682); DMTCL place point 23.807662,90.368418 |
| Gulistan | 23.7280,90.4120 | 23.7276,90.4106 | Zero Point, Gulistan — https://en.nearbywiki.org/detail/77885156 (23.7276442,90.4105668) |
| Kamalapur | 23.7315,90.4265 | 23.7320,90.4262 | Kamalapur railway station — https://en.wikipedia.org/wiki/Kamalapur_railway_station |
| Gabtoli | 23.7835,90.3380 | 23.7837,90.3442 | Gabtoli Bus Terminal place point 23.783717,90.344181 (old point was ~600 m west toward the bridge) |
| Sayedabad | 23.7190,90.4280 | 23.7154,90.4276 | Sayedabad Bus Terminal place point 23.715418,90.427573 |
| Motijheel | 23.7330,90.4175 | 23.7281,90.4191 | Motijheel metro station — https://en.wikipedia.org/wiki/Motijheel_metro_station (old point ~550 m too far north) |
| Shahbag | 23.7385,90.3950 | 23.7383,90.3958 | Shahbag intersection — https://en.wikipedia.org/wiki/Shahbag |
| Gazipur Chourasta | 23.9900,90.3840 | 23.9897,90.3820 | https://opentravelguide.com/bangladesh/dhaka/gazipur/attractions/gazipur-chowrasta/ ; bus stand https://wikiofinfo.com/gazipur-chowrasta-bus-stand/ |
| Board Bazar | 23.9410,90.4000 | 23.9477,90.3888 | Board Bazar place point 23.947704,90.388781 (old point ~1.3 km east of the highway sequence) |
| Konabari | 23.9750,90.3370 | 24.0000,90.3400 | Konabari BSCIC area ≈24.00°N,90.34°E beside Tangail–Gazipur highway — https://www.banglajol.info/index.php/JESNR/article/download/14817/10557 (old point sat south of Jarun, against route order) |
| Fantasy Kingdom | 23.9140,90.2930 | 23.9359,90.2923 | Fantasy Kingdom Complex place point 23.935933,90.292288 (old ~2.4 km south) |
| Nandan Park | 23.9220,90.2850 | 24.0300,90.2395 | https://www.latlong.net/place/nandan-park-bangladesh-21483.html (24.030012,90.239090) |
| Chandra | 23.9920,90.2900 | 24.0470,90.2394 | Chandra Bus Stand place points 24.047953,90.23917 / 24.0457,90.239538 |
| Nobinagar | 23.8930,90.2700 | 23.9124,90.2598 | Nabinagar Bus Stand place point 23.912435,90.259796; National Martyrs' Monument nearby https://sritisoudho.com/en/visit/location/ |
| Jakir Hossen Road | 23.7610,90.3800 | 23.7570,90.3665 | Was an exact duplicate of Khamar Bari (Farmgate side). Jakir Hossain Road is in Mohammadpur near Town Hall (23.759606,90.365764) — https://www.thedailystar.net/malodour-chokes-mohammadpur-62974 . New point is an approximate point along the road between Salimullah Road and Shankar route neighbours |
| Beribadh | 23.7970,90.3350 | 23.8189,90.3418 | Mirpur Beribadh place point 23.818884,90.341774 (Botanical Garden Gate-2 side); old point was far south near Amin Bazar, against Rupnagar→Beribadh→Birulia order |
| Birulia | 23.8730,90.3360 | 23.8473,90.3398 | Birulia Bus Stand place point 23.847251,90.339838 |

## Added missing coordinates

| Stop | New | Source |
|---|---|---|
| Dhamrai | 23.9083,90.2170 | https://en.wikipedia.org/wiki/Dhamrai_Upazila (town reference) |
| Sreepur | 24.2011,90.4843 | https://en.wikipedia.org/wiki/Sreepur |
| Baromi | 24.2400,90.5180 | Barmi Bazar, Sreepur — place points 24.245423,90.520126 / 24.236864,90.517424; rounded midpoint |
| Nila Market | 23.8342,90.4847 | Neela Market, Purbachal Express Highway place point 23.834239,90.484737 |
| Zirani Bazar | 23.9901,90.2583 | Zirani Bazar place point 23.990083,90.258284 |
| Jamgora | 23.9339,90.2926 | Fantasy Kingdom office, Jamgora place point 23.933908,90.292601 |
| Proshika Moor | 23.8095,90.3606 | Proshika headquarters, Mirpur place point 23.809472,90.360646 |
| Metro Hall | 23.6250,90.5053 | Metro Haller Moor, Narayanganj place point 23.625004,90.505253 |
| Nawabganj | 23.7232,90.3770 | Nababganj Bazar, Lalbagh place point 23.72317,90.37698 (Old Dhaka — **not** Nawabganj Upazila) |
| Meghna Ghat | 23.6123,90.6110 | Meghna Ghat, Sonargaon — https://bdbanklist.com/dutch-bangla-bank/narayanganj/meghna-ghat/ |
| Maleker Bari | 23.9663,90.3799 | Maleker Bari Bus Station place point 23.966283,90.379861 |
| Shimultola | 23.9371,90.2870 | Shimultola, Jamgora address place point 23.937107,90.286965 |
| Palli Bidyut | 23.9264,90.2624 | Palli Bidyut Bazar, Savar place point 23.926389,90.262388; https://bdbanklist.com/dutch-bangla-bank/dhaka/savar-palli-bidyut/ |
| Savar Cantonment | 23.9126,90.2647 | Savar Cantonment place point 23.912584,90.264685 |
| Narshinghapur | 23.9317,90.3074 | Narsinghpur Bus Stand, Ashulia place point 23.931697,90.307408 |
| Sura Bari | 23.9750,90.3140 | Surabari, Kashimpur place points 23.974096,90.316792 / 23.976035,90.312227; rounded |
| Jarun | 23.9936,90.3219 | Jarun, Kashimpur Road place point 23.993554,90.32187 |
| Shonbari Sreenagar | 23.5453,90.3001 | Shonbari, Sreenagar, Munshiganj place point 23.545264,90.300133 |
| Mazar Road Konabari | 23.7960,90.3490 | **Interpolated** midpoint between Mazar Road and Rupnagar route neighbours (Mirpur Konabari, not Gazipur); no named place source found — treat as rough |

Place points above are public map-place references (Facebook/Meta place
data surfaced in web search), cross-checked against route-neighbour order;
they are approximate, not surveyed.

## Checked and kept (bus-stop point better than building centroid)

- Farmgate 23.7570,90.3895 — matches junction; metro station is NW of it.
- Airport 23.8430,90.4080 — Airport Road bus point; terminal/runway is west.
- Mohakhali 23.7775,90.4020 — flyover/intersection, not terminal centroid.
- Tongi 23.8917,90.4115 — bus stop, not Tongi Junction station centroid.
- Baipayl 23.9400,90.2740 — within the junction place-point cluster.

## Still missing (no credible context-specific source — not guessed)

Route stops: `Signal` (generic cantonment name), `Bot Tola` (sources place
it both sides of Kawran Bazar), `Kalampur` (two place points ~3 km apart),
`Kashimpur` (no bus-stop point; road point conflicts with route order),
`Rajendrapur` (southern Keraniganj/Dhaka–Mawa one, not Gazipur),
`Gazipura` (Sataish Road, Tongi — address only, no point).
These still render via the app's between-neighbours interpolation and do
not appear in nearest-stops.

Also unresolved: `Dhaka Uddan` / `Mohammadpur Beribadh` share one exact
point (adjacent locality names; no source to separate them), and BN-only
names without coordinates: Kuril Chourasta, Hasnabad, Nimtola, Kuchimura
(not in any route).

## Validation (2026-12-21)

- 196 routes, 285 route stops, 286 coordinate entries, 6 missing (above).
- All coordinates inside greater service-area bounds
  (lat 23.46–24.24, lon 89.785–90.611; far termini Manikganj, Paturia,
  Maowa, Sreepur/Baromi, Meghna Ghat are legitimate).
- Exact duplicates: only Dhaka Uddan / Mohammadpur Beribadh (above).
- Route-adjacency gaps >3 km are sparse-list highway gaps
  (e.g. Keraniganj→Maowa, Hemayetpur→Manikganj, Shonbari→Chandra in a
  sparse stop list), not coordinate errors; changed stops' neighbour
  distances are all sane for their corridor.
- Nearest-stops first result correct for sample points at Mirpur 10,
  Gulistan Zero Point, and Farmgate junction.
- Map pins: 63, every pin has coordinates.
