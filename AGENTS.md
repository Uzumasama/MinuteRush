# AGENTS.md — MinuteRush

Read this whole file at the start of EVERY session. Then open `docs/TASKS.md`.
These rules override your own preferences. If a rule and a task conflict, stop and ask (see §9).

---

## 1. What this project is

MinuteRush is a free, static website of very short browser mini-games (15–60 s).
Audience: anyone with a few spare minutes — people queuing or waiting, teenagers,
people on a break after work or activity. Therefore: **mobile first, one-handed,
quiet by default, interruptible, works on weak connections, no account needed.**

- Hosting: Cloudflare Workers static assets (`wrangler.jsonc`, `assets.directory = "."`).
- Language: **the website is English-only** (owner decision D2). Never translate anything or add a language switch.
- Current games (in `index.html`, inline script): Quick Tap (`tap`), Memory Grid (`memory`), Number Rush (`number`).
- Goal: grow to **20 games**, built one task at a time, following `docs/TASKS.md`.

Source of truth:
| File | Purpose |
|---|---|
| `AGENTS.md` (this file) | Rules, architecture, contracts |
| `docs/TASKS.md` | Ordered task list + progress checkboxes + owner decisions |
| `docs/GAME_SPECS.md` | Exact mechanics for every game |

---

## 2. Hard constraints (never break these)

1. **No build step in deployment.** Cloudflare serves the repo as-is. Anything generated
   must be generated locally and **committed**. Never rely on a deploy-time build.
2. **Do NOT add `package.json`, `package-lock.json`, `node_modules`, or any dependency.**
   Browser code: plain ES modules, no libraries, no CDN. Node scripts: built-ins only.
3. **Do NOT loosen the CSP** in `_headers` (`default-src 'self'`, `script-src 'self' 'unsafe-inline'`,
   `connect-src 'self'` …). No new origins, no external fonts/images/scripts, no analytics,
   no ads, no tracking, no `fetch` to other sites. Adding rules to `_headers` is allowed only
   when a task says so (e.g. `Cache-Control` for `/sw.js`).
4. **Everything in the repo root is public** (`assets.directory = "."`). Non-site files must be
   listed in `.assetsignore`. The bootstrap commit already lists: `AGENTS.md`, `README.md`, `docs/`, `scripts/`, `tests/`.
   If you create any new non-site file/folder, add it to `.assetsignore` in the same commit.
5. **Never delete, rename or edit** `googleaa3e7f24ca809c94.html`, `googlef00bdb4660e504e3.html`
   (Search Console verification), or `robots.txt` (unless a task says so).
6. **Never change existing localStorage keys or their meaning** (see §6). Players' records must survive.
7. **Never invent personal data**: do not make up an email address, company name or legal text.
   `contact.html` may still contain a placeholder email — leave it and tell the owner in the PR.
8. **Do not decide owner decisions** (see "Owner decisions" in `docs/TASKS.md`). If a task needs one
   that is still `OPEN`, skip that task and say so in your final message.
9. **Safety for the audience (many teenagers):** no chat, no free-text public input, no user-generated
   content shown to others, no collecting personal data, no external links added except to the
   site's own pages.
10. **No flashing faster than 3 times per second** anywhere. Respect `prefers-reduced-motion`.
11. **Do not touch** `.github/` contents unless a task says so. Look at what is there first.

---

## 3. Target architecture

Created step by step in Phase 0 (do not create everything at once):

```
index.html                    home: hero, daily card, filters, GENERATED game cards, info/FAQ
about.html contact.html privacy.html choose-a-game.html   existing static pages
<slug>-guide.html             one guide per game (hand-written, existing 3 keep their URLs)
play/<slug>.html              GENERATED game pages (served at /play/<slug>)
404.html                      not-found page (noindex)
css/site.css                  shared styles (extracted from index.html)
js/core/*.mjs                 shared engine (storage, rng, scheduler, dom, runner, share, ...)
js/registry.mjs               list of all games + metadata (single source of truth)
js/games/<slug>.mjs           one file per game (+ optional js/data/*.mjs)
js/home.mjs  js/play.mjs      page bootstrappers
sw.js  manifest.webmanifest  icons/        (PWA, Phase 1)
scripts/generate.mjs          generates play pages, home cards, sitemap, sw.js
scripts/check.mjs             static validation (must pass before every commit)
scripts/serve.mjs             tiny local static server with correct MIME types
tests/*.test.mjs              node:test unit tests for pure logic
docs/                         TASKS.md, GAME_SPECS.md, DATA_SOURCES.md
```

- Use the **`.mjs`** extension for all JavaScript modules so Node can import them without `package.json`.
- Use **root-absolute** URLs in HTML (`/js/play.mjs`, `/css/site.css`). Link to pages
  **without `.html`** (as the existing guides do: `quick-tap-guide`). Before generating sitemap or
  links, read the existing `sitemap.xml` and mirror its format; keep every existing URL in it.
- Canonical host: keep the constant `SITE_URL` in `js/config.mjs` equal to what the current pages
  use (`https://minuterush-github.cokso344.workers.dev`). Do not change it (owner decision D3).

---

## 4. Contracts

### 4.1 Registry entry (`js/registry.mjs`)

```js
{
  id: 'reaction-timer',        // storage id (= slug for new games). Immutable after release. Legacy: 'tap','memory','number'
  slug: 'reaction-timer',      // URL slug: /play/<slug> and /<slug>-guide. Legacy slugs: quick-tap, memory-grid, number-rush
  title: 'Reaction Timer',
  icon: '⚡',                   // one emoji
  category: 'reflex',          // reflex | memory | logic | word | calm
  mood: 'challenge',           // challenge | focus | chill
  tagline: '…',                // <= 90 chars, shown on cards
  description: '…',            // 70–160 chars, used as <meta name=description> of the play page
  intro: '…',                  // <= 140 chars, shown on the ready screen
  timing: 'untimed',           // countdown | elapsed | untimed
  durations: null,             // or [15,30,60] (countdown only); subset of [15,30,60]
  defaultDuration: null,       // or one of durations
  modes: ['normal','daily'],   // subset of normal | daily | zen
  score: { direction:'lower', unit:'ms', tiers:[450,350,280] },  // or null (no score, e.g. calm games)
  scoreVersion: 1,             // bump when scoring rules change; see §6
  order: 4,                    // display order, unique, ascending
  data: []                     // optional list of js/data modules the game needs
}
```
`tiers` = `[bronze, silver, gold]` thresholds. `higher`: score >= threshold. `lower`: score <= threshold
(so the list goes from easiest to hardest). `tiers: null` is allowed.

### 4.2 Game module (`js/games/<slug>.mjs`)

```js
export const logic = { /* PURE functions: no DOM, no storage, no timers. Unit-tested. */ };

export function create(ctx) {
  // build UI inside ctx.root using h() from core/dom.mjs
  return {
    start() {},          // called once, right after create()
    pause() {},          // freeze anything not driven by ctx.after/every/frame
    resume() {},
    timeUp() {},         // only for timing:'countdown' — MUST end by calling ctx.finish(...)
    destroy() {},        // remove listeners/DOM; must be idempotent
  };
}
```

**Module top level must not touch** `window`, `document`, `localStorage`, `navigator`
(tests import every game in Node). All DOM work happens inside `create`.

`ctx` provided by `core/runner.mjs`:

| Member | Meaning |
|---|---|
| `root` | empty element the game owns |
| `mode` | `'normal' \| 'daily' \| 'zen'` (a friend challenge is `normal` with a fixed seed) |
| `duration` | seconds for countdown games, else `null` |
| `rng()` | float in [0,1) from the round seed (mulberry32). Use only for things drawn **once at the start** |
| `subRng(key)` | independent deterministic rng for `key` (e.g. `'q7'`) = `mulberry32(hashString(seed + ':' + key))`. Use it for anything keyed to progress (question 7, board 3, spawn 12) |
| `seed` | integer seed in use (random in normal mode, date-based in daily, from the link in a friend challenge) |
| `setScore(n)`, `addScore(n)`, `getScore()` | live score; `addScore` never goes below 0 |
| `setHud(label, value)` | secondary HUD cell (e.g. "Moves", 12). Use for games without a live score |
| `finish({score, detail?, failed?})` | ends the round once; later calls are ignored. `failed:true` = not recorded as a best |
| `announce(msg)` | polite aria-live message. Keep them short and infrequent |
| `vibrate(ms \| pattern)` | no-op if disabled/unsupported |
| `after(ms, fn)`, `every(ms, fn)`, `frame(fn(dt))` | **pause-aware** timers; return `cancel()`; auto-cancelled on destroy. `frame` passes `dt` in seconds, clamped to 0.05 |
| `elapsed()` / `timeLeft()` | seconds, pause-aware |
| `reducedMotion` | boolean |

### 4.3 Rules that prevent the usual agent mistakes

Inside `js/games/` and `js/data/` the following are **forbidden** (`scripts/check.mjs` greps for them):
`setTimeout(`, `setInterval(`, `requestAnimationFrame(`, `Math.random(`, `Date.now(`, `new Date(`,
`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval(`, `new Function`, `fetch(`, `localStorage`.
Use `ctx.after/every/frame`, `ctx.rng()`, `h()`, and the core storage module instead.

**Determinism (daily + friend challenges):** two players with the same seed must see the same item at the
same index, whatever they did before. So: generate item *i* from `ctx.subRng('<kind>'+i)`; use `ctx.rng()`
only for things drawn once at the start; never draw randomness in an input handler; difficulty ramps depend on the
item index or elapsed game time, never on the score.

**Safe text:** put user-visible text with `textContent`/`h()`. Never put URL parameters, storage values
or anything dynamic into HTML strings.

**Score integrity:** the score a game passes to `finish` must be a finite integer within the sane range
in its spec. Core clamps anything else.

---

## 5. Conventions

- Mobile first. Minimum tap target 48×48 px with ≥ 8 px gaps. Primary controls (Start, Pause, answers)
  sit in the lower half of the screen (thumb zone). Use `touch-action: manipulation`. Use `pointerdown`
  for reflex games, `click` elsewhere. Ignore events with `event.isTrusted === false`.
- Keyboard: every game must be playable with keyboard (spec lists keys). Visible focus ring stays.
- Accessibility: meaningful `aria-label`s, one polite live region (`ctx.announce`), color is **never**
  the only cue (add shape/symbol/text). Text contrast ≥ 4.5:1 (UI) / 3:1 (large). Reduced motion respected.
- Quiet by default: **no audio at all** unless a task adds an opt-in setting. Vibration is opt-out in settings.
- Performance: a game module ≤ 20 KB source (data files excluded); a data file ≤ 100 KB; home page
  loads no game code (games are imported dynamically on the play page only).
- Styling: reuse CSS variables in `css/site.css` (`--bg --panel --text --muted --accent --mint --line --danger`).
  Game-specific CSS goes in a `<style>` element created by the game and removed in `destroy()`, or in
  `css/games/<slug>.css` linked by the generated play page. Prefer the second for anything > 40 lines.
- Naming: files/slugs `kebab-case`; JS `camelCase`; constants `UPPER_SNAKE`; registry `id` lowercase `[a-z0-9-]`.
- Comments: explain *why*, not *what*. Every game file starts with a 3-line header: name, one-line rule, spec section.
- Commits: small, imperative, prefixed with the task id: `T2.1: add Reaction Timer`.

---

## 6. localStorage (the only keys allowed)

All keys start with `minuterush-`. Every read is wrapped in try/catch and validated; invalid → default.
Only `js/core/storage.mjs` may touch `localStorage`.

| Key | Value |
|---|---|
| `minuterush-best-<id>[-v<N>][-<d>s]` | integer best. No `-v` for scoreVersion 1; `-v2` for version 2, etc. No `-<d>s` for 60 s or non-timed games; `-15s`, `-30s` for other durations |
| `minuterush-total-games` | integer, rounds finished |
| `minuterush-streak` | JSON `{"count":n,"last":"YYYY-MM-DD"}` (local date) |
| `minuterush-daily-<id>-<YYYY-MM-DD>` | JSON `{"score":n,"detail":"…"}` — the one scored daily attempt |
| `minuterush-last-game` | game id |
| `minuterush-settings` | JSON `{"vibration":true,"lastDuration":{"<id>":30}}` |

- Legacy keys `minuterush-best-tap|memory|number` and `minuterush-total-games` already exist: **keep them as is**.
- When a game's scoring rules change, bump `scoreVersion`; the old record is simply no longer read (never deleted).
- Adding a key = update this table **and** `privacy.html` in the same task.

URL parameters (all validated, never trusted): `?mode=daily|zen`, `?d=15|30|60`,
`?c=<seed>&s=<score>` (friend challenge; `c` = digits only, 0 ≤ c ≤ 2147483647; `s` = digits only, 0 ≤ s ≤ 99999).
Anything else is ignored. A challenge score is shown as "a friend's score", never as verified.

---

## 7. Workflow for every task (follow in order)

1. `git status` must be clean. Base on up-to-date `main`.
   If the previous task's PR is **not merged yet**, STOP and tell the owner (tasks edit the same files).
2. Open `docs/TASKS.md`. Pick the **first unchecked task whose `Needs:` tasks are all checked** and which
   is not blocked by an `OPEN` owner decision. Never skip ahead, never batch two tasks.
3. Read: this file, the task, and for games the matching section of `docs/GAME_SPECS.md`.
   Read the existing files the task touches **before** editing them.
4. Branch: `codex/<task-id>-<short-slug>` (e.g. `codex/t2-1-reaction-timer`).
5. Implement exactly the task. If you notice something else worth fixing, add it under "Backlog" in
   `docs/TASKS.md` instead of doing it now.
6. Run, in this order, and fix until all pass:
   ```
   node scripts/generate.mjs
   node scripts/check.mjs
   node --test tests/
   ```
   (Before T0.4 exists, run only what exists.) Commit generated files together with their sources.
7. Verify in a browser if you can (`node scripts/serve.mjs`, open `http://localhost:8788/`). If you
   cannot run a browser, say so explicitly and rely on the checklist in the PR body.
8. Tick the task in `docs/TASKS.md` and add one line to its "Log" (date, branch, notes).
9. Open a PR titled `[T2.1] Reaction Timer`. Body must contain: what changed, files added,
   commands run + results, and the **manual QA checklist** below with items you could not verify marked ☐.
10. Stop. Do not start the next task in the same PR.

### Manual QA checklist (paste into every PR; for game tasks)

- [ ] Opens at `/play/<slug>`; ready screen shows intro and a Start button
- [ ] Round runs, score updates, round ends correctly, result screen shows score + best
- [ ] Pause button works; switching tab/locking screen pauses; Resume continues without losing time
- [ ] Back to games works mid-round with no console errors and no leftover timers
- [ ] Play again works 3 times in a row (no duplicated listeners)
- [ ] Phone width 360 px: nothing overflows, controls reachable with the thumb
- [ ] Keyboard-only play works
- [ ] Reduced-motion setting does not break the game
- [ ] Offline/reload (after Phase 1) still loads the page
- [ ] Guide page exists, links to the game, and the sitemap lists both
- [ ] No console errors/warnings

---

## 8. Definition of done

A task is done only when: acceptance criteria in the task are met · `generate`, `check`, `test` all pass ·
no file outside the task's scope changed (except generated output) · `.assetsignore` still correct ·
`docs/TASKS.md` updated · PR opened with the checklist.

---

## 9. Stop and ask (do not guess) when

- A task needs an `OPEN` owner decision, or an email/legal/brand detail you would have to invent.
- A spec is ambiguous or contradicts this file, or the existing code contradicts a spec.
- You would have to add a dependency, a new external origin, a new storage key not in §6, or loosen CSP.
- A data source (word list, etc.) has no clearly permissive license (CC0, public domain, MIT, Apache-2.0, CC-BY with attribution recorded).
  Never copy KBBI or any dictionary/word list whose license you cannot verify. Record URL + license in `docs/DATA_SOURCES.md`.
- Tests fail for a reason you do not understand after two honest attempts.
- The repo state differs from what `docs/TASKS.md` assumes (e.g. a file the task says exists is missing).

When you stop, say exactly: what you did, what blocks you, and the smallest question that unblocks you.

---

## 10. Things that are out of scope unless a task says so

Accounts/login · server code · databases · global leaderboards · audio · ads · analytics · push notifications ·
translations · changing the visual identity (colors/typography) · renaming existing URLs · removing the existing
three games or their records.
