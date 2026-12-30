# Π.Ε.Γ.Π. Prep Studio

A private, browser-based study app for the Greek **Π.Ε.Γ.Π.** (Πιστοποιητικό Επάρκειας Γνώσεων για Πολιτογράφηση) examination, built from the official **Νοέμβριος 2026 Τράπεζα Θεμάτων** of the Greek Ministry of Interior.

## Start the app

**Double-click `start-pegp.bat`** (or run `start-pegp.ps1`).

It starts a tiny local server and opens:

> **http://127.0.0.1:4173/**

Keep the black server window open while you study. Press Ctrl+C to stop it. The server only listens on your own computer (127.0.0.1).

You can also run it manually:

```powershell
node server.mjs
```

If port 4173 is busy, set `PORT=4174` before starting.

## Access it on your phone (GitHub Pages)

The repo includes a ready GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) that publishes only the `app/` folder to GitHub Pages. See [DEPLOY_GITHUB_PAGES.md](DEPLOY_GITHUB_PAGES.md) for the step-by-step push/deploy instructions, phone installation and the differences from the local server version (AI grading works directly with DeepSeek; the bank-update check needs the local server; progress is device-local).

## What is inside

| Section | Content |
|---|---|
| **Theory bank** | All 300 official questions: Geography 70, History 80, Culture 70, Institutions of the State 80. 152 multiple-choice (including 3 select-all-that-apply), 52 true/false sets (auto-marked), 96 open-format records — most presented as interactive matching/sorting or map worksheets, with free-recall items on self-check. |
| **Practice** | Smart spaced repetition, subject practice, all-in-order practice, bookmarks, single-question drill, self-check for written formats. Answers are checked against the official answer key. |
| **Word-bank matching (drag & drop)** | 25 official sentence-completion questions where you choose words/phrases from a word bank — including **Geography Θέμα 16**. Drag a word into a gap, or tap a word then tap its gap; answers are checked automatically per gap. |
| **Two-column sorting (drag & drop)** | All 4 official sorting questions: **Geography Θέμα 44, 46, 47** and **Culture Θέμα 69**. Drag/tap items into the correct column — e.g. Ποταμοί / Λίμνες, Ηπειρωτική / Νησιωτική Ελλάδα, or Πάσχα / Πρωτοχρονιά–Φώτα; checked automatically. |
| **Στήλη Ι ↔ Στήλη ΙΙ matching (drag & drop)** | All 25 official pair-matching questions across the whole bank: Geography 45 · History 54–60 · Culture 3, 6, 19, 25, 33, 40, 44, 54, 60, 62 · Institutions 5, 60–65. Drag/tap a lettered answer from Στήλη ΙΙ onto the matching row in Στήλη Ι; checked automatically per row. |
| **Geography Map Lab** | Interactive, offline map of Greece with two colour layers: **Regions of Greece (13)** and **Π.Ε. — Regional Units (74)**, both with names and unique colours. Also 73 labelled places from all 20 official Geography map tasks (Q51–Q70): cities, islands, rivers, lagoons, lakes, bridges, waterfalls, marble areas, spa towns, ports and regions. 14 place-layer toggles, jump-to-place search, English names, a map quiz and a **Map worksheet** where you place numbered dots, write names and get checked. |
| **Mock exam** | 20 auto-marked official questions in the real distribution (4 Geography · 6 History · 4 Culture · 6 Institutions), 2 points each, 40 points total, pass ≥ 20/40. Timer optional. |
| **Listening** | All 50 official recorded topics; audio is streamed directly from the official Ministry URL for each topic (internet needed). 5 multiple-choice + 5 true/false items each (15 points). Auto-marked. |
| **Writing** | All 100 official reading-and-writing topics. Reading text, Part A, Part B, the writing task and the official answer key. The 80–100 word Greek essay can be graded by DeepSeek AI (12-point scale). |
| **Study status — Listening & Writing** | Each Listening or Writing topic can be marked **✓ Listened / ✓ Done** (green) or **⚑ Needs review** (yellow). The status colors and counts appear on the topic lists, are saved in the browser and are included in progress export/import. Click the active button again to clear a mark. |
| **Speaking** | All 25 official photo-based speaking topics with the scanned topic page, microphone recording, browser speech-to-text (Greek), editable transcript and optional DeepSeek AI feedback (15-point scale, transcript-based only). |
| **Review** | Due questions, bookmarks, spaced-repetition schedule explanation. |
| **English translations** | Machine English translations are shown under the Greek text for all 300 theory questions (including options and true/false statements), all 50 listening topics, all 100 writing titles and Parts A/B/C questions, and all 25 speaking topics + warm-up questions. Toggle **EN on / EN off** at the top of a question or in Settings. Reading passages stay in Greek. |
| **Settings** | DeepSeek API key, model, daily goal, progress export/import, reset, official-bank update check, translation toggle. |

The app also renders the official **scanned page** for every theory question and speaking topic (203 JPEG page images) so you can see original maps, photos and diagrams.

## AI grading — how to enable it

1. Open **Settings** in the app.
2. Paste your **DeepSeek API key** (format `sk-...`) and press **Save settings**.
3. Choose `deepseek-chat` (recommended) or `deepseek-reasoner`.
4. Go to **Writing → any topic → Writing task**, or **Speaking → any topic**, type/transcribe your answer and click **Grade with AI**.

The key is stored **only in your browser's local storage**. When you grade through the local app, the local server (`server.mjs`) forwards the request to `https://api.deepseek.com/chat/completions`; on the static GitHub Pages version the app calls DeepSeek directly from the browser. In both cases the server/statics never writes the key to disk. Use **Settings → Test AI connection** to verify.

AI feedback is a **practice estimate**, not an official Π.Ε.Γ.Π. score. For speaking, the AI sees only the transcript, so pronunciation/accent cannot be assessed.

**Browser speech-to-text** while recording works best in Chrome or Edge with Greek (`el-GR`) recognition. If it is unavailable, you can record the audio and type the transcript manually.

## Progress & privacy

- Progress, correct/wrong counts, spaced-repetition boxes, exam attempts, drafts, essay and speaking feedback, and the API key are stored in `localStorage` in this browser profile on this computer.
- **Export** creates a JSON backup (without the API key). **Import** restores a backup. **Reset** clears progress but keeps the key.
- The app no longer bundles the MP3 files (previously 283 MB). Each listening topic stores the official audio URL (for example `…/getExamTopicAudio/485/907951`) and streams it from `exetaseis-ithageneia.ypes.gr`; internet is required for audio playback and the offline map/data cache does not include audio.
- Playback depends on the Ministry server staying available. The removed local MP3s are backed up in `_source/audio-offline/` (not deployed) in case you ever need to bundle them again.
- No external fonts, analytics or trackers are loaded.
- The official bank was downloaded on 18 December 2026 from the Ministry platform `https://exetaseis-ithageneia.ypes.gr/`.

## Official bank updates

- A scheduled check runs every 3 days starting **15 January 2027**, comparing the stored snapshot (`2026/11`, November 2026, 475 items) with the Ministry site. When a newer bank appears the check will report the changes and update the app data.
- Inside the app, **Settings → Check Ministry for updates** calls `api/bank-update` and compares the exam period and general-category document IDs/titles with the stored snapshot.
- When a newer edition is ingested later: update the JSON files in `app/data/` (and `meta.json`), then bump `CACHE` in `app/sw.js` (for example `pegp-studio-v2-…`) so the offline service worker picks up the new data.

## Files

```
app/                 static front-end + data + page images (about 25 MB)
  index.html
  styles.css
  app.js             core, state, dashboard, theory home, review, mock landing
  app-session.js     practice sessions, spaced repetition, exam
  app-language.js    listening, writing, speaking, AI helpers, settings
  app-boot.js        global event wiring + boot
  app-map.js         Geography Map Lab: Leaflet map, layers, place info, map quiz
  app-matching.js    word-bank drag & drop / tap matching and automatic checking
  vendor/leaflet/    Leaflet 1.9.4 (local, offline map engine)
  data/theory.json   300 theory questions
  data/written.json  100 writing topics (texts, questions, answers)
  data/listening.json 50 listening topics, answers and official audio URLs
  data/speaking.json 25 speaking topics + intro questions
  data/meta.json     bank snapshot metadata
  data/translations.json  machine English translations (all question texts)
  data/geo-map.json  Map Lab entities, categories and 20 official map tasks
  data/greece-units.geojson  74 Greek regional-unit boundaries (open data, offline)
  data/regions.json  13 administrative regions: names, colours, labels, unit mapping
  data/units.json  74 Π.Ε.: Greek/English names, unique colours, label centres
  data/matching.json  structured 25 word-bank matching questions
  data/column-sort.json  four two-column classification/sorting questions
  data/column-pairs.json  all 25 Στήλη Ι ↔ Στήλη ΙΙ pair-matching questions
  pages/             203 scanned official pages (theory + speaking)
  icons/             PWA icons
  sw.js              offline shell/data service worker
server.mjs           local static server + DeepSeek proxy + bank update check
start-pegp.bat       double-click launcher (opens browser)
start-pegp.ps1       PowerShell launcher
_source/             download/parse scripts, original official PDFs, test scripts
                     (audio-offline/ holds the removed local MP3 backup; gitignored, not deployed)
```

## Geography Map Lab

Open **Geography map** in the sidebar, the dashboard card, or **Theory → Geography → Map lab**. The map works offline: boundary polygons come from the local [Greek prefecture units GeoJSON dataset](https://github.com/peterdsp/greece-prefectures-and-units), and Leaflet is bundled in `app/vendor/leaflet/`.

- **Explore map** — use **Colour map by** to switch between the **Regions of Greece (13)** layer and the **Π.Ε. — Regional Units (74)** layer. Both colour the map, add name labels and have a legend; the 74-unit layer shows a «Π.Ε. …» label at each regional unit and all 74 names/colours in the sidebar list. The colour layers are alternatives; toggle a selected layer off for the plain map. The 14 place layers work independently; show labels, jump to a place by name, or tap any marker for its Greek/English name, category, official task and related practice button.
- **Map quiz** — choose one official task (Q51–Q70) or all 20. A place name is shown and you click its dot; names are hidden, wrong choices reveal the right dot in green. Results, best streaks and missed places are tracked in local storage.
- **Map worksheet** — choose any official map task (or open it directly from a Geography map question). The blank map has no answer dots: click the map to place the required number of numbered dots (e.g. 4 for Q63), type the place name for each dot, optionally drag a dot to refine its position, then press **Check map**. It accepts Greek or English names, small accent/ending typos and name order different from the official list. Short names exactly as printed in the task are accepted even when the stored full name adds a kind word: e.g. Μεσολογγίου for Λιμνοθάλασσα Μεσολογγίου, Πολυφύτου for Λίμνη Πολυφύτου, or Ευρίπου Χαλκίδας for Γέφυρα Ευρίπου Χαλκίδας. Q60 accepts any 2 of 3 volcano islands, Q64 any 4 of 5 North Aegean islands and Q68 any 2 of 4 citrus regional units. Region answers (Q61–Q63) are checked against the actual region polygons; Π.Ε. answers (Q68) against the regional-unit polygons; other places use a fair-radius check around the official location. After checking, it shows a score, per-dot feedback and the official answer, and draws green rings at the correct locations. Try again with **Clear**.
- **Accuracy** — city, island, lagoon, lake, bridge and island labels were geocoded with OpenStreetMap/Nominatim and then refined for obvious mismatches. Markers for regions, rivers and broad areas are representative points, not outlines. In case of doubt, the official scanned page and original Greek wording remain authoritative.

## Word-bank matching (drag & drop)

These are the 25 official questions that ask you to choose words/phrases from a list to fill numbered gaps: **Geography 5, 9, 15–20, 27**, **History 62, 68**, **Culture 15, 17, 35, 56, 61** and **Institutions 39, 40, 42–48**. They are recognised automatically when you open them in Theory practice. The original prompt is restructured into clean sentences with numbered gaps and a word bank. Some questions have an extra unused option (Geography 15, Culture 61) or repeated options (Geography 27 uses «την Τουρκία» twice; Culture 15 has «Δελφών» twice).

- **Desktop:** drag a word/phrase chip into a gap; you can drag a filled gap to another gap to move it.
- **Phone/tablet:** tap a word chip to select it, then tap the gap. Tap a filled gap to send that word back to the bank.
- Press **Check answers**. Each gap is marked green (correct) or red (wrong), you get a score like 4 / 4, and the official answer is shown. If all gaps are correct, the question counts as correct in your practice progress.
- **Reset gaps** clears your placements before checking.

## Two-column sorting (drag & drop)

This interactive format is used for the four questions that ask you to place a list of items into two columns: **Geography 44** (Ποταμοί / Λίμνες), **Geography 46** and **Geography 47** (Ηπειρωτική Ελλάδα / Νησιωτική Ελλάδα), and **Culture 69** (Πάσχα / Πρωτοχρονιά–Φώτα).

- The draggable items start in the **Items to sort** bank (eight for Geography, four for Culture 69).
- **Drag** an item into either column, or **tap** an item then tap a column; on desktop you can also drag a placed item to the other column.
- Tap a placed item to send it back to the bank. **Check answers** requires all items to be placed.
- Each item is marked green or red; you get a score like 8 / 8 and the official grouping. A fully correct question counts as correct in your practice progress.
- **Reset** returns all items to the bank before checking.

## Στήλη Ι ↔ Στήλη ΙΙ pair matching (drag & drop)

**25 official pair-matching questions** across the 300-question bank are now interactive:

- **Geography:** Θέμα 45
- **History:** Θέματα 54–60 (including **Θέμα 56**)
- **Culture:** Θέματα 3, 6, 19, 25, 33, 40, 44, 54, 60, 62
- **Institutions:** Θέματα 5, 60–65

How it works:

- Στήλη Ι shows the numbered items; Στήλη ΙΙ shows the lettered answer options.
- **Drag** a lettered option onto the matching numbered row, or **tap** an option then tap the row. Tap a filled row to remove its answer. To move an answer, drag it directly or tap the used option and choose another row.
- Press **Check answers**: every row turns green or red, you get a score like 4 / 4, and the official answer is shown as `1 → Γ. Περσικοί Πόλεμοι`, etc.
- A fully correct matching counts as correct in your practice progress; **Reset** clears the answers before checking.
- The English translation toggle still works; the drag-and-drop interface itself uses the official Greek terms.

After the full-bank audit, the only remaining non-interactive open items are **22 free-recall/short-answer prompts** (e.g. “name four mountains”), which stay on reveal-and-self-check because many answers can be correct, and the 20 Geography map tasks, which have the **Map worksheet**.

## Notes and limitations

- **English translations are machine translations** (Google Translate / MyMemory public endpoints), included as a reading aid. They may contain small errors — gender pronouns or natural-sounding alternatives are not guaranteed. The Greek text is the exam's official wording; always rely on it in case of doubt. You can hide all translations with the **EN on/off** button on a question or in Settings.

- The theory bank text is extracted from the official PDFs. Page scans are included because maps/photos cannot be represented in text; if a Greek word's spacing looks unusual in the extracted text, open the scanned official page from the question.
- Writing and listening questions in the official paper are manually marked by real examiners; the app's auto-marking exists only for the theory and listening items and uses the official answer key.
- The app's mock exam currently covers the 20-question **theory section** only (40 points). The language sections are trained separately in the Language lab.
- The app is a personal study aid and is not affiliated with the Ministry of Interior or with any commercial prep platform.
- Next Π.Ε.Γ.Π. sitting announced by the Ministry: **Sunday 18 April 2027**.
