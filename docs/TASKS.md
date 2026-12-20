# TASKS — MinuteRush roadmap for Codex

How to use: read `AGENTS.md` §7 first. Do **one** task per PR, in order.
A task is available when every task in its `Needs:` is ticked `[x]` and it is not blocked by an `OPEN` decision.
Tick the box and add a Log line when the PR is opened.

Game numbering: the 3 existing games + 17 new = **20 games**.

---

## Owner decisions (agent: never decide these)

| ID | Question | Status | Effect while OPEN |
|---|---|---|---|
| D1 | Word-game language for Daily Word and Word Scramble | **DECIDED: `en`** (English word lists only) | Word games are unblocked. Licensing and profanity rules of GAME_SPECS G11/G12 still apply |
| D2 | Translate the UI? | **DECIDED: English only** — the website stays in English | No translation, no language switch, no `hreflang`. Still keep user-visible text in `TEXT` constants (cleaner code) |
| D3 | Custom domain? | **OPEN** (default: keep `*.workers.dev`) | Do not change `SITE_URL`, canonical or sitemap host |
| D4 | Real contact email for `contact.html` | **OPEN** | Leave the placeholder; mention it in the PR of T5.3 |
| D5 | App icons for PWA | **OPEN** (default: generate simple icons) | T1.12 may generate flat icons with `scripts/make-icons.mjs`; say in the PR that the owner can replace them |

The owner edits the Status column. Treat any status other than `OPEN` as decided, and follow the written value.

---

## Standard game checklist (SGC) — used by every game task

1. Create `js/games/<slug>.mjs` from the matching section of `docs/GAME_SPECS.md`. Copy numbers exactly. Ambiguity → stop and ask.
2. Add the registry entry (values from the spec's "Registry" line) — keep `order` unique and ascending.
3. Put all pure logic in `export const logic` and write `tests/<slug>.test.mjs` for **every test listed in the spec**.
4. Follow AGENTS §4.3 (no forbidden tokens, determinism, safe text) and §5 (mobile, a11y, quiet).
5. Write `<slug>-guide.html` by copying the structure of `quick-tap-guide.html` (read it first): title ≤ 60 chars,
   meta description 70–160 chars, canonical, JSON-LD like the existing guides, **≥ 350 words of original text**
   (what it trains, how to play, scoring, 5 tips, 3 FAQ), link to `/play/<slug>`, link to `choose-a-game`.
   No medical/health or "improves your IQ" claims.
6. `node scripts/generate.mjs && node scripts/check.mjs && node --test tests/` all green.
7. Do **not** edit `choose-a-game.html`, `about.html` or home copy — the batch review task does that.
8. PR with the manual QA checklist (AGENTS §7).

---

## Phase 0 — Foundation (no new features, no visible change for players)

- [x] **T0.1 Hygiene** — Needs: none
  - `.assetsignore` already received `AGENTS.md`, `README.md`, `docs/`, `scripts/`, `tests/` in the bootstrap commit that added these docs. Verify the lines are present (add any that are missing); do not duplicate them.
  - Create `404.html` in the site style, `<meta name="robots" content="noindex">`, a link back to `/`. (`wrangler.jsonc` already uses `404-page`.)
  - Done when: only those two files changed; existing pages untouched.

- [x] **T0.2 Extract shared CSS and config** — Needs: T0.1
  - Move the `<style>` block of `index.html` **verbatim** into `css/site.css`; link it with `<link rel="stylesheet" href="/css/site.css">`. Do not edit guide pages.
  - Create `js/config.mjs` exporting `SITE_URL` (value currently used in `index.html` canonical, without trailing slash) and `SITE_NAME = 'MinuteRush'`.
  - Done when: home page looks and behaves exactly as before.

- [x] **T0.3 Core modules** — Needs: T0.2
  - Create in `js/core/`: `dom.mjs` (`h(tag, attrs, ...children)`: builds elements, children strings become text nodes, supports `class`, `dataset`, `aria-*`, boolean attrs, `on<Event>` handlers; never parses HTML),
    `storage.mjs` (the only module touching localStorage; API per AGENTS §6: `readInt, writeInt, readJSON(key, validate, fallback), writeJSON, bestKey(id, scoreVersion, duration), getBest, setBest, getTotalGames, incTotalGames`; accepts an injectable storage object for tests; every call try/catch),
    `rng.mjs` (`mulberry32, hashString` (FNV-1a 32-bit, unsigned), `subRng(seed, key)` = `mulberry32(hashString(seed + ':' + key))`, `randomSeed, shuffle` (Fisher–Yates, returns new array), `randInt(rng,min,max)` inclusive, `pick`),
    `dates.mjs` (`localDateKey(date)` → `YYYY-MM-DD`, `daysSinceEpoch(date)` = difference in **calendar days** using `Date.UTC(y,m,d)/86400000`, so DST cannot shift it),
    `scheduler.mjs` (`createScheduler({now, raf})` with `after, every, frame, pause, resume, clearAll`; pause-aware; remaining time preserved; injectable clock for tests),
    `score.mjs` (`isBetter(direction,a,b)`, `tierFor(score, scoreMeta, duration, defaultDuration)` → 0–3 (for countdown games thresholds are scaled linearly by `duration/defaultDuration`, rounded, min 1), `sanitizeScore(n)` → finite integer in [0, 99999] or null),
    `runner.mjs` (see below).
  - `runner.mjs` re-implements the current game shell from `index.html`: header with game title, HUD (time, score or custom stat), progress bar (`role="progressbar"`), play area, `aria-live` status line, Start / Back buttons, ready screen (registry `intro`), result screen (same text as today: "Time's up!", "Your score: N", best-score message). It builds the `ctx` described in AGENTS §4.2 (including `subRng`) and drives `create → start → (pause/resume) → timeUp/finish → destroy`. Countdown games: core owns the 1 s timer and calls `timeUp()` at 0. Pause UI is added later (T1.1) — but the state machine must already support `paused`.
  - Tests: `tests/core.test.mjs` — rng determinism, `subRng` independence per key, and shuffle is a permutation; scheduler pause/resume with a fake clock; score helpers; storage with a fake storage (including corrupt values); dates across a DST change.
  - Done when: tests pass. Nothing user-visible changes yet.

- [x] **T0.4 Registry, generator, checker, server** — Needs: T0.3
  - `js/registry.mjs`: exports `GAMES = []` plus `validateRegistry(games)` implementing every rule of AGENTS §4.1 (enums, unique `id`/`slug`/`order`, lengths, duration subsets, tier ordering, `defaultDuration ∈ durations`, `modes` subset, `timing:'countdown'` ⇔ `durations` present).
  - `js/play.mjs`: reads `data-slug` from `#game-root`, finds the entry, dynamic-imports `/js/games/<slug>.mjs`, mounts the runner. Unknown slug → friendly message + link home. If the module throws, show an error panel and a link back; never leave a blank page.
  - `scripts/templates/play.html`: head (title `"<title> — Free 1-Minute Game | MinuteRush"` ≤ 65 chars, description from registry, canonical, og/twitter tags, theme-color, viewport-fit=cover, `<link rel=stylesheet href=/css/site.css>` and `/css/games/<slug>.css` only if that file exists, JSON-LD of type `WebPage` plus `BreadcrumbList`), header like home, `<main><div id="game-root" data-slug="…">`, `<noscript>` message, link to guide, generated "More games" list, footer like home, `<script type="module" src="/js/play.mjs">`. Banner comment `<!-- GENERATED by scripts/generate.mjs — do not edit -->`.
  - `scripts/generate.mjs`: writes `play/<slug>.html`; rewrites between markers `<!-- GENERATED:GAME_CARDS:START -->` / `<!-- GENERATED:GAME_CARDS:END -->` in `index.html` (skip with a notice if the markers are absent); regenerates `sitemap.xml` (read the current file first; keep static page URLs and URL style; add `/play/<slug>` and `/<slug>-guide` for every game); idempotent (second run changes nothing).
  - `scripts/check.mjs`: implements all checks listed in "Checker rules" at the bottom of this file. Exit code 1 on any error. Prints a short list.
  - `scripts/serve.mjs`: dependency-free static server on port 8788, repo root, MIME map for `.html .css .mjs .js .json .webmanifest .svg .png .xml .txt`, clean URLs (`/about` → `about.html`, `/play/x` → `play/x.html`), 404 → `404.html`.
  - `tests/registry.test.mjs`: validates the registry and dynamically imports every `js/games/*.mjs` in Node (proves no top-level DOM access).
  - Done when: with the empty registry all commands pass and `generate` is idempotent.

- [x] **T0.5 Port Quick Tap** — Needs: T0.4
  - Implement `js/games/quick-tap.mjs` as **exact parity** with the current behavior (spec section L1). Add registry entry `id:'tap', slug:'quick-tap'`. Existing guide `quick-tap-guide.html` stays; make sure the sitemap generator keeps it.
  - Done when: `/play/quick-tap` plays identically to today and uses the same storage key.

- [x] **T0.6 Port Memory Grid** — Needs: T0.5 — parity with spec L2. `id:'memory', slug:'memory-grid'`.

- [x] **T0.7 Port Number Rush** — Needs: T0.6 — parity with spec L3. `id:'number', slug:'number-rush'`.

- [x] **T0.8 Home page from the registry** — Needs: T0.7
  - In `index.html`: add the GAME_CARDS markers around the card list (generated cards: icon, title, tagline, "Play →" link to `/play/<slug>`, `Personal best` line with `id="best-<id>"`, `data-category`, `data-mood`); load `/js/home.mjs` (module) instead of the inline engine and **delete the inline game engine**.
  - `js/home.mjs`: fills personal bests, total games, "combined best" (unchanged behavior for now), and the daily card with the same day-rotation as today (`tap, memory, number`), linking to `/play/<slug>`.
  - Replace the "Three quick games…" info panel wording with count-free wording ("A few quick games. One minute at a time.") and replace the 3-article grid by a generated list of guide links (also between markers `GUIDE_LINKS`). Keep How-to-play and FAQ text; fix the FAQ statements that are no longer true.
  - Done when: parity audit passes — for each of the 3 games play a round on the new page, confirm score rules, best-score storage under the legacy keys, total-games counter, and that old records still show. Home page JS is < 8 KB and imports no game code.

---

## Phase 1 — Platform features (make the site fit short, interrupted breaks)

- [x] **T1.1 Pause and auto-pause** — Needs: T0.8
  - Pause button in the lower control row; overlay "Paused" with a big Resume button; keys `P`/`Escape`. Auto-pause on `visibilitychange` (hidden) and `pagehide`; **never** auto-resume. Core timer, scheduler and the game's `pause()/resume()` all freeze. Back button while paused works.
  - Done when: lock-screen/tab-switch during a round never costs time; no timers leak (verify via the scheduler's active-count in a test).

- [x] **T1.2 Duration choice 15/30/60 s** — Needs: T1.1
  - Add `durations:[15,30,60], defaultDuration:60` to `tap`, `memory`, `number`. Ready screen shows a segmented control (only for games with `durations`), remembers the last choice per game in `minuterush-settings`, `?d=` pre-selects. Best keys per AGENTS §6 (60 s keeps the legacy key). HUD/progress use the chosen duration. Result shows "30 s".
  - Done when: three durations record separate bests; 60 s record equals the legacy value.

- [x] **T1.3 Result screen v2** — Needs: T1.2
  - Result shows score + unit, previous best, "New best!" when better (`isBetter`), tier badge (🥉🥈🥇 **with text** "Bronze/Silver/Gold") when the game has `tiers`, `failed` handling, buttons: **Play again** (primary), **Next game** (suggest: next game by `order` with the same `mood` other than the current one; fallback: next by order), **Back to games**. Games with `score:null` show a completion message instead. Move focus to the result heading and announce it.
  - Done when: works for higher and lower directions (tested with `score.mjs` unit tests).

- [x] **T1.4 Share result + streak** — Needs: T1.3
  - `core/share.mjs`: text `MinuteRush ⚡ <Title> — <score> <unit> <tier emoji>\n<url>` (omit score line parts that do not exist). Try `navigator.share` (must be called in the click handler), else `navigator.clipboard.writeText`, else select a read-only `<textarea>` with "Copy this text". Visible confirmation text "Copied!".
  - Streak per AGENTS §6 (`minuterush-streak`); updated when a round finishes in `normal` or `daily` mode (not `zen`). Home dashboard: replace the "Combined best scores" box by **Day streak 🔥 N**; keep "Games played".
  - Update `privacy.html` to mention the new on-device keys in plain words.
  - Done when: streak logic is unit-tested (same day, next day, gap, corrupt value).

- [ ] **T1.5 Quick Tap v2** — Needs: T1.4 — spec U1. `scoreVersion: 2`.
- [ ] **T1.6 Memory Grid v2** — Needs: T1.5 — spec U2. `scoreVersion: 2`.
- [ ] **T1.7 Number Rush v2** — Needs: T1.6 — spec U3. `scoreVersion: 2`.
  - For each: update the matching guide page text if it describes rules that changed. Tests listed in the spec.

- [ ] **T1.8 Daily and Zen modes** — Needs: T1.7
  - Daily: `seed = hashString(id + ':' + localDateKey())`. One **scored** attempt per day, stored under `minuterush-daily-<id>-<date>`. After it is used, the daily page shows the saved result and a "Practice (not recorded)" button. Zen: `?mode=zen`; no recording; for countdown games there is no timer and a "Finish" button which calls `timeUp()`.
  - Registry: `tap: ['normal','daily']`, `memory: ['normal','daily','zen']`, `number: ['normal','daily','zen']`.
  - Home daily card: `dailyList = games whose modes include 'daily'` sorted by `order`; today's game = `dailyList[daysSinceEpoch() % dailyList.length]`; card shows "Done ✓ <score>" if completed; links to `/play/<slug>?mode=daily`.
  - Ready screen shows a mode chip row (Normal / Daily / Zen) only for the modes the game supports.
  - Done when: two browsers on the same date get identical puzzles (verify by logging the first generated pattern in a test using the seed).

- [ ] **T1.9 Friend challenge links** — Needs: T1.8
  - After a `normal` round with a score, show **Challenge a friend**: shares `<url>/play/<slug>?c=<seed>&s=<score>&d=<duration>`. Opening such a link shows a banner (text only): "A friend scored N. Can you beat it?", runs the round with that seed, and the result screen compares. Validate parameters exactly as AGENTS §6 and render only via `textContent`.
  - Done when: invalid/oversized/non-numeric `c`/`s`/`d` are ignored (unit tests for the parser in `core/challenge.mjs`).

- [ ] **T1.10 Catalog: filters, Random, Play now** — Needs: T1.9
  - Home: category chips (All, Reflex, Memory, Logic, Word, Calm) and mood chips (All, Challenge, Focus, Chill) filtering the static cards by toggling `hidden` (without JS every card stays visible). Buttons in the hero: **▶ Play now** (last played game from `minuterush-last-game`, else today's daily game) and **🎲 Random game**. Hide chips whose category has no games. Update `minuterush-last-game` when a round starts.
  - Done when: filters are keyboard-operable (`aria-pressed`), a count "N games" is announced politely.

- [ ] **T1.11 Settings** — Needs: T1.10
  - Settings dialog (gear button on play pages, native `<dialog>`): **Vibration** on/off (default on), shown only if `navigator.vibrate` exists. `ctx.vibrate` obeys it. No audio setting yet.
  - Done when: setting persists in `minuterush-settings` and survives reload.

- [ ] **T1.12 PWA and offline** — Needs: T1.11
  - `manifest.webmanifest` (name, short_name `MinuteRush`, `start_url: "/"`, `display: "standalone"`, `background_color`/`theme_color` `#101322`, icons 192 + 512 PNG incl. one `purpose: "maskable"`), `<link rel="manifest">` and `<meta name="theme-color">` on all pages.
  - Icons: use owner-supplied `icons/icon-192.png`, `icon-512.png` if present; otherwise generate flat icons with a dependency-free `scripts/make-icons.mjs` (zlib PNG encoder, rounded square `#101322` with an accent-colored lightning-bolt polygon).
  - `sw.js` generated from `scripts/templates/sw.js` by `generate.mjs`: precache list = all site pages, `css/`, `js/`, manifest, icons; `BUILD_ID` = hash of the contents of those files (so any change refreshes the cache); navigation requests **network-first** with cache fallback; other same-origin GET requests cache-first; ignore non-GET and cross-origin; `skipWaiting` + `clients.claim`; delete old caches on activate. Register it from `js/core/pwa.mjs` only on `https:` or `localhost`.
  - `_headers`: add a block `/sw.js` with `Cache-Control: no-cache` (do not touch the `/*` block).
  - Update `privacy.html` (game files are stored on the device for offline use).
  - Done when: after one visit the home page and any game page load with the network disabled; `check.mjs` verifies every precached path exists.

---

## Phase 2 — Batch 1 (5 quick games)

All tasks: Needs T1.12 (first one) or the previous task. Use the **SGC**.

- [ ] **T2.1 Reaction Timer** — spec G1 — Needs: T1.12
- [ ] **T2.2 Color Clash** — spec G2 — Needs: T2.1
- [ ] **T2.3 Math Sprint** — spec G3 — Needs: T2.2
- [ ] **T2.4 Pattern Echo** — spec G4 — Needs: T2.3
- [ ] **T2.5 Breath Bubble** — spec G5 — Needs: T2.4 (first game with `score: null`; make sure result, share, streak and tiers code paths handle it)
- [ ] **T2.6 Batch 1 review** — Needs: T2.5
  - Update `choose-a-game.html` with all games so far (short comparison: category, mood, typical length, one-line "best when…"), `about.html` game count wording if present, and the home FAQ if needed.
  - Audit: run every game once in a narrow viewport; confirm `check.mjs` clean; list any console warnings; add found issues to Backlog (do not fix unrelated things here).

## Phase 3 — Batch 2 (5 games)

- [ ] **T3.1 Card Pairs** — spec G6 — Needs: T2.6
- [ ] **T3.2 Whack-a-Dot** — spec G7 — Needs: T3.1
- [ ] **T3.3 Quick Count** — spec G8 — Needs: T3.2
- [ ] **T3.4 Sum Target** — spec G9 — Needs: T3.3
- [ ] **T3.5 Stack Tower** — spec G10 — Needs: T3.4 (first canvas game; follow the canvas rules in the spec)
- [ ] **T3.6 Batch 2 review** — Needs: T3.5 — same as T2.6 for the new games.

## Phase 4 — Batch 3 (6 games; word games last)

- [ ] **T4.1 Mini Sudoku 4×4** — spec G13 — Needs: T3.6 (first `timing:'elapsed'` game: if the runner lacks the count-up HUD, add it **in this task** and test it)
- [ ] **T4.2 Slide 8** — spec G14 — Needs: T4.1
- [ ] **T4.3 Calm Sort** — spec G15 — Needs: T4.2
- [ ] **T4.4 Odd One Out** — spec G16 — Needs: T4.3
- [ ] **T4.5 Daily Word** — spec G11 — Needs: T4.4 (D1 = `en`)
- [ ] **T4.6 Word Scramble** — spec G12 — Needs: T4.5 (D1 = `en`)
  - Both word tasks: create `js/data/words-en.mjs` and `docs/DATA_SOURCES.md` entry (URL, license, date). Unverifiable license → stop (AGENTS §9).
- [ ] **T4.7 Batch 3 review** — Needs: T4.6

## Phase 5 — Last game and finishing

- [ ] **T5.1 Dodge Lane** — spec G17 — Needs: T4.4
- [ ] **T5.2 Copy and navigation pass** — Needs: T5.1 — update `choose-a-game.html`, `about.html`, home hero/FAQ text for the final catalog; make sure every game has a guide and is reachable in ≤ 2 taps from home.
- [ ] **T5.3 Docs and final audit** — Needs: T5.2
  - Rewrite `README.md` (how to run locally with `node scripts/serve.mjs`, how to add a game, how to deploy). Remove stale statements from `README.txt` (it says "open index.html"; modules need a server).
  - Final audit: all checks pass; every game's QA checklist run on a 360 px viewport; list remaining placeholders (contact email, D1–D5) in the PR for the owner.

---

## Checker rules (`scripts/check.mjs`)

Errors (exit 1):
1. Registry valid (AGENTS §4.1). For each game: module exists; `play/<slug>.html` exists and equals generator output; `<slug>-guide.html` exists; sitemap lists play + guide URLs; `tests/<slug>.test.mjs` exists (except legacy ports before T0.8).
2. In `js/games/**` and `js/data/**`: none of the forbidden tokens of AGENTS §4.3. In all of `js/**`: `localStorage` only inside `js/core/storage.mjs`; no `innerHTML|outerHTML|insertAdjacentHTML|document.write|eval(|new Function`.
3. No external resources: any `src=`/`href=`/`url(`/`import` pointing to `http(s)://` or `//` except `<link rel="canonical">`, `og:url`, `og:image`, JSON-LD values, `sitemap.xml`, and `http://www.w3.org/2000/svg`.
4. Every `.html` page: `lang`, `<title>` (≤ 65 chars), meta description (70–160), canonical equ

## Log

- 2026-12-20 — `codex/t0-1-hygiene`: verified `.assetsignore` and added a styled, noindex 404 page.
- 2026-12-20 — `codex/t0-2-shared-css-config`: extracted the home CSS verbatim and added site configuration constants.
- 2026-12-20 — `codex/t0-3-core-modules`: added pure core helpers, a pause-aware scheduler, runner shell, and core tests.
- 2026-12-20 — `codex/t0-4-tooling`: added the registry, page generator, static checker, local server, and directory test entry point.
- 2026-12-20 — `codex/t0-5-quick-tap`: ported Quick Tap with its legacy 60-second score key and verified play, replay, and browser history.
- 2026-12-20 — `codex/t0-6-memory-grid`: ported the legacy tile rounds, fixed sitemap generation with multiple games, and verified scoring in Chromium.
- 2026-12-20 — `codex/t0-7-number-rush`: ported five-number rounds with deterministic shuffling and verified scores, results, and the legacy record in Chrome.

- 2026-12-20 — `codex/t0-8-home-registry`: connected generated home cards and guide links; automated checks and browser parity audit pass; three completed rounds raised total 3 → 6 while legacy bests stayed 4/3/4.

- 2026-12-20 — `codex/t1-1-pause`: added pause overlay, keyboard shortcuts and automatic pause; scheduler and browser checks pass.

- 2026-12-20 — `codex/t1-2-duration`: added duration choices, per-game preferences and separate records; verified a 15-second round in browser.

- 2026-12-20 — `codex/t1-3-results`: added result details, tiers, focus and next-game navigation; 18 tests pass.

- 2026-12-20 — `codex/t1-4-share-streak`: added optional result sharing, device-local streaks and privacy disclosure; 20 tests pass.
