# Masjid al-Haram 3D · المسجد الحرام

A three-dimensional model of al-Masjid al-Haram in Makkah that runs in a web browser, with a guide to the ʿumrah and the Hajj in Arabic and English. Built with TypeScript and three.js. No account, plugin or server is needed.

**Open it:** https://nabilelnour15.github.io/masjid-al-haram-3d/

The online version is rebuilt from the `main` branch of this repository, so it can lag behind work that has not been pushed yet.

> **Please read first.** This is an independent project, not an official one. The Quranic and other inscriptions have not yet been checked by a qualified reader, and the guides to the ʿumrah and the Hajj have not been reviewed by a scholar. Do not rely on it for a religious ruling.

## Contents

- [What you can do](#what-you-can-do)
- [Controls](#controls)
- [Run it on your computer](#run-it-on-your-computer)
- [Project structure](#project-structure)
- [How the model was built](#how-the-model-was-built)
- [Accuracy and limits](#accuracy-and-limits)
- [Performance](#performance)
- [References and resources](#references-and-resources)
- [Licences and credits](#licences-and-credits)

## What you can do

**Start**

- First steps that take about a minute: each one waits until you have done it, and all of it can be skipped. The **?** button shows help for what you are doing at that moment
- The model opens at the present date and time in Makkah
- A small map with your place on it, and a list of places to go to

**Explore**

- The Kaaba with its cloth, belt, curtain, door, Black Stone, Mizab, Hijr Ismail and Maqam Ibrahim
- The courtyard (mataf), its marble and sandstone arcades, the first floor and the roof
- The minarets, the gates, the Abraj Al Bait clock tower and the town around
- The first floor with its way of tawaf, the bridges, and the upper level between Safa and Marwa
- The whole ground floor inside: King Fahd expansion, the halls around the courtyard with the Kaaba in view, the northern expansion, and the gallery between Safa and Marwa
- Every numbered gate, with its sign, to walk in and out
- Seven fixed views, a guided flight, free flight, and a search for places by name
- A comparison mode that lays a real photograph over the matching view

**Take part**

- Walk the tawaf, seven rounds, among other pilgrims
- Walk the saʿi, seven trips between Safa and Marwa
- Join the prayer rows and follow the postures, in the courtyard, the halls, on the first floor, on the roof or in the squares
- Tap a spot to walk there

**Learn**

- An ʿumrah guide in eight steps, with the words said at each step, separate points for men and women, checklists, counters and short answers for when something goes wrong
- A Hajj guide in nine steps, from the arrival to the farewell tawaf: for tamattuʿ, qiran or ifrad, with the dates of the next Hajj, a map of the holy places drawn to scale, photographs, a pebble counter for each day and answers for when something goes wrong
- A source link for the rulings in both guides
- A **voice guide** in Arabic and English, for the ʿumrah and the Hajj: it reads each step and its duʿāʾs, and speaks at each place during tawaf and saʿi. It stays silent until you switch it on
- **Walk in and see it**: the first sight of the Kaaba, with the duʿāʾs reported for that moment and an honest note on how strong the reports are

**Set the scene**

- Time of day with sun, moon and Makkah prayer times; night lighting
- Rain and dust
- A camera mode with aperture, shutter speed, ISO and focus, and saving a photograph
- Arabic (right to left) or English, large text, light or dark menus

## Controls

Drag to look around; scroll or pinch to move closer. All actions are also in the menus.

**On a phone or tablet**

| To do this | Do that |
|---|---|
| Look around | Move one finger on the picture |
| Look by moving the device | Tap the button with the small phone, lower right. An iPhone asks for permission first |
| Go down to the ground | Tap **Walk**, or tap a spot twice |
| Walk | Tap the floor, or push the green circle with the left thumb; farther is faster |
| Fly | Tap **Fly**. The green circle flies where you look, **Up** and **Down** change the height, two fingers apart fly forward. The higher, the faster |
| See more of the picture | The small arrow folds a panel or bar down to its title; the title can also be pulled down |

**With mouse and keyboard**

| Key | Action | Key | Action |
|---|---|---|---|
| `X` | Look around (orbit) | `H` | People on or off |
| `F` | Walk freely | `R` | Prayer rows |
| `Y` | Fly | `L` | Place names |
| `B` | Tawaf | `N` | Day or night |
| `I` | Saʿi | `K` | Raised Kiswah (as in the Hajj season) |
| `J` | Pray in the rows | `C` | Compare with the photograph |
| `M` | ʿUmrah and Hajj guide | `G` | Camera panel |
| `T` | Guided flight | `O` | Take a photograph |
| `1`–`7` | Fixed views | `V` | Finest detail (strong computers) |
| `Z` | High quality (soft shadows, reflections) | `0` | Automatic sharpness |
| `U` | Hide all menus | `P` | Frame rate and scene size |
| `Space` | Walk by itself, or pause the clock | `Esc` | Close or go back |

While walking or flying: `W` `A` `S` `D` or the arrow keys move, `Shift` goes faster, and `E` / `Q` go up and down when flying.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer and a browser with WebGL 2.

```
git clone https://github.com/nabilelnour15/masjid-al-haram-3d.git
cd masjid-al-haram-3d
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with live reload |
| `npm run build` | Type check, then build the site into `dist/` |
| `npm run preview` | Serve the built site |

### Publishing

A push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml), which builds the site and publishes it with GitHub Pages. The `dist/` folder is static, so any static host can serve it. To serve it from a sub-folder, pass the path when building: `npm run build -- --base=/folder-name/`.

## Project structure

```
index.html            page shell
src/
  main.ts             starts the app and connects the parts
  world.ts            builds the scene
  config.ts, plan.ts  dimensions and plan of the Kaaba
  northplan.ts        plan of the northern expansion
  innerplan.ts        plan of the halls on the ground floor
  upperplan.ts        plan of the first floor
  controls.ts         orbit, walk, fly, tawaf and saʿi movement
  goto.ts, links.ts   tap to walk; doors and stairs between places
  ui.ts, ui.css       menus and panels
  i18n.ts             Arabic and English
  guide.ts            the guide to the ʿumrah and the Hajj
  voice.ts, speech.ts the voice guide and the lines it speaks
  labels.ts           place names
  heroes.ts           the seven fixed views
  astro.ts, sky.ts    sun, moon, prayer times and sky
  light.ts, gi.ts     lighting, including light calculated in advance
  ao.ts               stored soft shading
  lens.ts             camera, exposure, focus, reflections
  lod.ts, geo.ts      levels of detail and mesh building
  mats.ts             materials
  sai.ts              the path of the saʿi
  data/               text of the guide and the Arabic phrases
  scene/              one file for each part of the mosque, the city and the people
public/
  audio/              recorded lines of the voice guide
  tex/                compressed textures (KTX2), small first versions in tex/lo
  load/               drawing for the loading page, made from the model
  bake/               shading and lighting calculated in advance
  basis/              texture decoder
  data/               building outlines from OpenStreetMap
  ref/, ui/           comparison photographs and view thumbnails
  credits.html        photo authors and licences
reference/SOURCES.md  full list of sources
```

**Coordinates:** 1 unit = 1 metre. x points east, z south, y up. The origin is the centre of the Kaaba at mataf level (21.42252 N, 39.82618 E).

The research files and the scripts that make the textures, baked lighting and test pictures are kept outside this repository. What is here is enough to run and build the app.

## How the model was built

1. **Plan and outlines** come from OpenStreetMap, and published figures give the main dimensions.
2. **Heights and positions** were measured by solving the camera position of openly licensed photographs against known points.
3. **Sacred text is never drawn or generated.** Lettering comes from straightened photographs of the real objects. Where no legible, openly licensed photograph exists, the panel is left plain.
4. **Ornament** is either traced from licensed photographs, or computed (star patterns, lattices, marble streaks) after their look.
5. **People** are faceless or have one shared general face, so nobody can be recognised.
6. **Photographs without an open licence** were used only to compare shapes and colours. No texture or lettering was taken from them.

The state shown is that of photographs dated from 2024 to 2026. The Kiswah hangs lowered by default; key `K` raises it as in the Hajj season.

## Accuracy and limits

This is a careful reconstruction, **not a survey**. Some values are published or mapped, many are estimated from photographs, and a few are unknown and filled with a plausible value.

| Item | Value used | How sure |
|---|---|---|
| Kaaba sides (door, Hijr, rear, Yemeni to Black Stone) | 11.68, 9.90, 12.04, 10.18 m | Published |
| Kaaba height | 13.1 m | Published; some sources print 15 m |
| Belt | 0.97 m high | Published 0.95 m; position measured on photographs |
| Curtain over the door | 3.33 × 6.35 m | No second source found |
| Courtyard | 169 × 197 m | Mapped |
| Minarets | 13: three of 89 m, ten of 139 m | Count published; tall height estimated |
| Clock tower | 601 m | Published and mapped |
| Gallery between Safa and Marwa | 394.5 m | Sources disagree (375 to 394.5 m) |

Known gaps:

- Parts of the belt on the south-west and north-west walls are plain gold, because no clear photograph was found.
- The plan of the King Fahd expansion and of the halls around the courtyard is measured on the public guide map. Heights, ceilings, lamps and service rooms are estimated.
- The main gates are all built in the manner of the King Abdullah Gate. In reality the older ones differ in detail. The doorways of the smaller gates have an estimated form; their numbers and places follow the guide map.
- The plan of the first floor is measured on the same map; its ceilings, lamps, carpets and screens are estimated.
- The voice of the guide is a **computer voice** (Google Gemini TTS), not a reciter. It does not recite the Quran; it only names the verses. Its pronunciation of the duʿāʾs has not been checked by a person yet, so learn the words from the text or from a teacher. All lines of both guides are recorded. If a recording does not load, the voice of your own device reads the line.
- Of the northern expansion only the ground floor can be walked on. Its plan is measured on the public guide map; the heights of the galleries, the inner doors and the number of lamps are estimated. The bands and roundels that carry sacred text in reality are left plain.
- The order of windows and doors along the outer walls is estimated.
- Barriers, lanes, carpets and women's prayer places change often in reality.
- Buildings far from the mosque are simple blocks.

## Performance

A computer with a dedicated graphics card is recommended. Measured in Microsoft Edge at 1920 × 1080 in December 2026:

| Graphics | Courtyard views |
|---|---|
| NVIDIA GeForce MX350 | about 52 to 60 frames a second |
| Intel Iris Xe, full resolution | about 14 to 21 frames a second |

On slower computers leave **Automatic sharpness** on (`0`), turn **High quality** off (`Z`), and switch people off (`H`). The page opens after about 10 MB have arrived; the finest textures follow in the background. Performance on phones has not been measured, and the view that follows the phone has been tested with simulated sensor readings only.

## References and resources

The full list, with the author, date, licence and use of each file, is in [reference/SOURCES.md](reference/SOURCES.md).

### Photographs and video

- [Wikimedia Commons](https://commons.wikimedia.org), the source of the openly licensed photographs and videos. Authors and licences are on the [credits page](https://nabilelnour15.github.io/masjid-al-haram-3d/credits.html).
- Clock tower textures: photographs by King Eliot and saudipics (CC BY-SA 4.0).
- The northern expansion inside: photographs and a film taken by the owner of this project in April 2026. They are not published here.

### Maps and terrain

- [OpenStreetMap](https://www.openstreetmap.org/copyright): outlines, courtyard, minarets, gates and buildings (ODbL 1.0)
- Terrain Tiles on AWS (Mapzen, terrarium format): the hills
- [Interactive guide map of the Haram](https://hajjmaps.seerab.com/hajjmapsapp/indexharamuamrah.html) (© ReasahAlharmain): plans of the ground floor and first floor, and gate numbers, read for measurements only, not copied

### Dimensions and facts

- [Saudipedia: sides of the Kaaba](https://saudipedia.com/en/article/1241/religion/the-grand-mosque/a-list-of-the-dimensions-of-the-four-sides-of-the-holy-kaaba)
- [Arab News: belt and cloth](https://www.arabnews.pk/node/2119016)
- [Al Jazeera: the Kaaba and the Kiswah](https://www.aljazeera.com/features/2026/5/25/whats-inside-the-kaaba-and-what-covers-it-the-story-of-the-kiswah)
- [Guinness World Records: clock face](https://www.guinnessworldrecords.com/world-records/105132-largest-clock-face)
- [Wikipedia: The Clock Towers](https://en.wikipedia.org/wiki/The_Clock_Towers)
- [Saudipedia: Safa and Marwa](https://saudipedia.com/en/safa-and-marwa)
- [Saudipedia: the third Saudi expansion](https://saudipedia.com/en/the-third-saudi-expansion-of-the-grand-mosque)
- [Arab News: the King Fahd extension](https://www.arabnews.com/node/270914)

### Prayer times

- Umm al-Qura method: [praytimes.org](https://praytimes.org/docs/methods), [aladhan.com](https://aladhan.com/calculation-methods)
- Checked against [globalprayertimes.org](https://globalprayertimes.org/saudi-arabia/mecca/timetable/)

### The ʿumrah guide

- [Ibn Baz: order of the rites and the Arabic wording](https://binbaz.org.sa/articles/196/%D8%A7%D8%B9%D9%85%D8%A7%D9%84-%D9%85%D9%86%D8%A7%D8%B3%D9%83-%D8%A7%D9%84%D8%B9%D9%85%D8%B1%D8%A9)
- [Dar al-Ifta: rulings and rites of ʿumrah](https://www.dar-alifta.org/en/article/details/103/the-umrah-rulings-and-rites)
- [Dorar al-Saniyyah: fiqh encyclopedia](https://dorar.net/feqhia/2988)
- [IslamQA](https://islamqa.info/ar/answers/276924)
- Hadith on [sunnah.com](https://sunnah.com/muslim:1218a)
- First sight of the Kaaba (Arabic): [report from ʿUmar](https://dorar.net/h/LZIU5sBL), [report through Makhul](https://dorar.net/h/oHP7aIfi), [Ibn Baz: nothing is proven](https://dorar.net/h/rtYyLLpt), [IslamQA on these reports](https://islamqa.info/ar/answers/109252)
- Zamzam (Arabic): [Islamweb](https://www.islamweb.net/ar/fatwa/101955), [IslamQA](https://islamqa.info/ar/answers/150368). Leaving the mosque: [Sahih Muslim 713](https://dorar.net/h/GKFx5lgu)
- [Quran.com](https://quran.com) for the verses named in the guide
- [Saudi Ministry of Health: health rules for ʿumrah 1447H](https://www.moh.gov.sa/en/HealthAwareness/Pilgrims-Health/Documents/Health-Regulations-Umrah-EN.pdf)
- [Nusuk: ʿumrah permit](https://www.nusuk.sa/en/service/umrah-permit/)

### The Hajj guide

- [Ibn Baz: the three kinds of Hajj, with the Arabic wording](https://binbaz.org.sa/fatwas/16511/%D8%B5%D9%81%D8%A9-%D9%85%D9%86%D8%A7%D8%B3%D9%83-%D8%A7%D9%84%D8%AD%D8%AC-%D8%A7%D9%84%D8%AB%D9%84%D8%A7%D8%AB%D8%A9)
- [Dorar al-Saniyyah: fiqh encyclopedia, the Hajj](https://dorar.net/feqhia/3017)
- Dar al-Ifta, Egypt: [the three kinds](https://www.dar-alifta.org/ar/Fatwa/Details/23973), [the pillars](https://www.dar-alifta.org/ar/haj/details/1191), [Muzdalifah](https://www.dar-alifta.org/ar/fatwa/details/12544/)
- [Saudi Ministry of Health: health rules for the Hajj 1447H](https://www.moh.gov.sa/HealthAwareness/Pilgrims-Health/Documents/Hajj-Health-Requirements-English-language.pdf)
- [Nusuk Hajj](https://hajj.nusuk.sa)
- Map: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Photographs: `public/credits.html`

Official rules change. Check the current requirements before you travel.

### Textures, fonts and software

| Resource | Used for | Licence |
|---|---|---|
| [ambientCG](https://ambientcg.com) Marble012, Marble016, Rock030 | Marble and rock surfaces | CC0 |
| [Readex Pro](https://fonts.google.com/specimen/Readex+Pro) | Menus, Arabic and Latin | SIL OFL 1.1 |
| [Amiri](https://fonts.google.com/specimen/Amiri) | Arabic phrases | SIL OFL 1.1 |
| [Google AI Studio](https://aistudio.google.com), Gemini 3.8 Flash TTS, voice "Elio" | Recorded lines of the voice guide | Google's terms |
| [three.js](https://threejs.org) | 3D rendering | MIT |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Fast ray casting | MIT |
| [Basis Universal](https://github.com/BinomialLLC/basis_universal) | Texture decoding | Apache 2.0 |
| [Vite](https://vite.dev) | Development server and build | MIT |
| [TypeScript](https://www.typescriptlang.org) | Language | Apache 2.0 |

## Licences and credits

- **Photographs, and textures made from them:** credit is required for CC BY and CC BY-SA works. Textures and pictures made from CC BY-SA photographs are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See the [credits page](public/credits.html).
- **Map data:** © OpenStreetMap contributors, ODbL 1.0.
- **Fonts and libraries:** under their own licences, listed above.
- **Source code:** no licence has been chosen yet, so all rights are reserved by the author.

## Reporting a mistake

Corrections are welcome, above all to inscriptions, to the guide and to dimensions. Please [open an issue](https://github.com/nabilelnour15/masjid-al-haram-3d/issues) and include a source.
