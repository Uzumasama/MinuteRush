# GAME_SPECS — exact mechanics of every MinuteRush game

Read `AGENTS.md` first (contracts, forbidden tokens, storage). Numbers here are **requirements**, not suggestions.
If something is missing or contradicts the code/AGENTS, stop and ask (AGENTS §9).

## Global rules for all specs

- **Score rule of thumb:** wrong answers cost 1 point (never below 0) unless the spec says otherwise.
- **Randomness:** never call `ctx.rng()` for anything keyed to progress. Use `ctx.subRng(key)` — e.g. `ctx.subRng('q'+i)` for question `i` — so two players with the same seed see the same item at the same index, whatever they did before. `ctx.rng()` is only for things drawn once at the start.
- **Difficulty ramps** depend on the item **index** or on **elapsed game time**, never on the player's score (keeps seeded games fair and testable).
- **Tiers** are `[bronze, silver, gold]`, defined for the game's `defaultDuration`. For countdown games with several durations the core scales thresholds linearly by `duration / defaultDuration` (rounded, min 1). They are first guesses; the owner will tune them from real play.
- **Result `detail`** is a short plain string shown under the score (e.g. `best 231 ms`). It must not contain user-provided text.
- **Pure logic** goes into `export const logic`. The "Tests" line of each spec is the minimum test list.
- **Strings:** keep every user-visible string in one `TEXT` object at the top of the module (future translation, decision D2).
- **Registry line:** values to copy into `js/registry.mjs`. Fields not listed use the defaults: `scoreVersion: 1`, `data: []`.
- Symbols for color-coded things must be **shape + color + text/aria**, never color alone.

Legend: ↑ higher is better · ↓ lower is better.

---

# Part 1 — Existing games: exact parity ports (Phase 0)

Reproduce the current behavior of `index.html` (commit on `main` before T0.8). Only these changes are allowed:
the shell moves into the runner, `Math.random` becomes `ctx.rng()` / `ctx.subRng()`, `setTimeout` becomes `ctx.after`, and
the shuffle in Number Rush uses Fisher–Yates (`core/rng.mjs`) instead of `sort(() => Math.random() - .5)`.
All user-visible texts and screen-reader announcements stay word for word.

## L1 — Quick Tap (`tap`, `/play/quick-tap`)

Registry: `id:'tap'`, `slug:'quick-tap'`, `title:'Quick Tap'`, `icon:'🎯'`, `category:'reflex'`, `mood:'challenge'`, `timing:'countdown'`,
`durations:null` (T1.2 adds them), `modes:['normal']`, `score:{direction:'higher',unit:'points',tiers:null}`, `order:1`.
Tagline/description/intro: reuse the existing card text and meta description from `index.html`.

Rules: one 76×76 px button labelled `＋` ("Tap target"); each click while the round runs = +1 point, small scale animation
(1 → .88 → 1, 100 ms); every 10th point announces `"<n> points. Keep going!"`. No misses exist.

## L2 — Memory Grid (`memory`, `/play/memory-grid`)

Registry: `id:'memory'`, `slug:'memory-grid'`, `title:'Memory Grid'`, `icon:'🧠'`, `category:'memory'`, `mood:'focus'`, `timing:'countdown'`,
`modes:['normal']`, `score:{direction:'higher',unit:'points',tiers:null}`, `order:2`.

Rules: 3×3 grid. Round starts with **3** lit tiles (level 3). Lit tiles are shown for **900 ms**, then hidden; player taps the remembered tiles.
Correct tile: +1, tile becomes "picked" and disabled. Wrong tile: −1 (min 0), tile flashes red for 300 ms (it stays pressable).
When all lit tiles are picked: level = min(8, level+1), next pattern after 350 ms. Taps are ignored while the pattern is shown.
Focus handling: after a redraw keep keyboard focus on the same cell (the current code does this — keep it). Texts: "Memorize the glowing tiles…", "Now tap every tile that glowed.", "Tiles to find: N".

## L3 — Number Rush (`number`, `/play/number-rush`)

Registry: `id:'number'`, `slug:'number-rush'`, `title:'Number Rush'`, `icon:'🔢'`, `category:'logic'`, `mood:'focus'`, `timing:'countdown'`,
`modes:['normal']`, `score:{direction:'higher',unit:'points',tiers:null}`, `order:3`.

Rules: each round = **5 distinct integers in 1–89**, shown shuffled in a 5-column button grid. Player taps them from smallest to largest.
Correct: +1, button disabled, feedback "Nice! Find the next number." Wrong: −1 (min 0), feedback "Not quite — try again!".
After the 5th correct, a new round after 250 ms.

---

# Part 2 — Upgrades of the existing games (Phase 1)

Each upgrade sets `scoreVersion: 2` (old records stay stored but are no longer shown). Update the matching guide page text.

## U1 — Quick Tap v2

Rules (replaces L1 rules). Play area ≥ 320 px tall; the target is an absolutely positioned round button.
- Diameter `diameter(hits) = max(52, 76 − floor(0.8·hits))` px (hits = successful hits this round).
- Lifetime `lifetime(hits) = max(650, 1400 − 25·hits)` ms. A target that expires is a **miss**.
- After every hit or expiry the target jumps to a new position `nextPosition(prev, rng)`: normalized `{x,y}` in [0,1]², at least **0.3** (normalized distance) from `prev`; try up to 20 draws then accept the last. Convert to pixels keeping the whole target inside the area with an 8 px margin. Draw from `ctx.subRng('t'+k)` where `k` is the spawn index.
- Hit: `points = 1 + min(3, floor(combo / 5))` where `combo` = consecutive hits before this one; then `combo++`.
- Miss (expired target **or** tap on empty area): −1 (min 0), `combo = 0`, brief red outline on the area (not color-only: also show "Miss").
- Input: `pointerdown` (primary pointer, `isTrusted`). Keyboard: **Space/Enter** hits the current target.
- Announce every 10th hit: `"<score> points. Keep going!"`.
- Registry changes: `modes:['normal','daily']`, `score.tiers:[25,45,70]`.
- Tests: `diameter`, `lifetime` at 0/10/30/100 hits; `pointsForHit` for combos 0,4,5,10,15,99; `nextPosition` always ≥ 0.3 from prev over 1000 seeds and deterministic.

## U2 — Memory Grid v2

- Level `L` starts at 1. `lit = L + 2` (3…10, cap level 8). Grid `n = lit ≤ 5 ? 3 : 4` (n×n). Show time `600 + 120·lit` ms.
- Pattern: `pickCells(n*n, lit, rng)` using `ctx.subRng('l'+roundIndex)`, partial Fisher–Yates, returns sorted distinct indices.
- Correct tile +1; wrong tile −1 (min 0). A round with **no wrong tap** gives **+1 bonus** and announces "Perfect round".
- After completion: `L = min(8, L+1)`, next pattern after 350 ms. Cells ≥ 48 px; 4×4 uses `repeat(4, minmax(48px, 64px))`.
- Registry changes: `modes:['normal','daily','zen']`, `score.tiers:[8,16,26]`.
- Tests: `litCount(L)`, `gridSize(lit)`, `showMs(lit)`; `pickCells` distinct/in range/deterministic/length.

## U3 — Number Rush v2

- Round `r` (1-based): `count = min(9, 5 + floor((r−1)/3))`; numbers distinct in **1–99**; every 4th round (`r % 4 === 0`) is **descending** ("Find the largest number first.").
- Display order is shuffled and must differ from both ascending and descending order (reshuffle up to 10 times, then swap the first two).
- Scoring unchanged (+1 / −1). Layout wraps in a 5-column grid. Draw from `ctx.subRng('r'+r)`.
- Registry changes: `modes:['normal','daily','zen']`, `score.tiers:[15,30,50]`.
- Tests: `roundConfig(r)` for r = 1,3,4,7,13; `makeRound` distinct/in range/answer order correct per direction/display order differs/deterministic.

---

# Part 3 — New games (in build order)

## G1 — Reaction Timer (T2.1)

Registry: `id:'reaction-timer'`, `slug:'reaction-timer'`, `title:'Reaction Timer'`, `icon:'⚡'`, `category:'reflex'`, `mood:'challenge'`,
`timing:'untimed'`, `durations:null`, `modes:['normal','daily']`, `score:{direction:'lower',unit:'ms',tiers:[450,350,280]}`, `order:4`.
- `tagline`: "How fast can you tap? Five tries, one average."
- `description`: "Test your reaction time in milliseconds. Wait for the signal, tap as fast as you can, and see your five-try average in this free browser game."
- `intro`: "Wait for the panel to say TAP NOW, then tap as fast as you can. Five tries."

Rules:
- One large panel (≥ 240 px tall). HUD custom stat: `setHud('Try', '1/5')`.
- States: **waiting** (dashed border, text "WAIT…") → **go** (mint fill, text "TAP NOW!") → **shown** (text "<n> ms", 1000 ms) → next try. Status is conveyed by text, not only color.
- Wait delays: pre-generate 20 delays `1500 + floor(r·3000)` ms from `ctx.subRng('delay')` (one rng, drawn at creation); try/false start `k` uses delay `k`.
- Tap during **waiting**, or a reaction **< 100 ms** = false start: show "Too soon!" for 900 ms, restart the wait with the next delay. False starts do not use a try.
- Reaction = tap time − time the green state was painted. Set green inside a `ctx.frame` callback and store that frame's timestamp; at tap use `event.timeStamp` (same clock). Comment why.
- No tap within **3000 ms** of go → that try counts as 3000 and shows "Too slow".
- `pause()` during **go** voids the try (restart wait on resume). Pause during waiting is fine (scheduler is pause-aware).
- After 5 valid tries: `finish({score: average rounded to integer, detail: 'best <min> ms'})`.
- Input: `pointerdown` on the panel; Space/Enter.
- Tests: `average` (rounding), `isFalseStart(ms)` (99 true, 100 false), `makeDelays(rng, n)` range and determinism.

## G2 — Color Clash (T2.2)

Registry: `id:'color-clash'`, `slug:'color-clash'`, `title:'Color Clash'`, `icon:'🎨'`, `category:'reflex'`, `mood:'challenge'`, `timing:'countdown'`,
`durations:[15,30,60]`, `defaultDuration:30`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'points',tiers:[8,15,24]}`, `order:5`.
- `tagline`: "Read the color, not the word."
- `description`: "A quick Stroop-style color game: tap the ink color of each word, ignore what it says. Free, 15 to 60 seconds, plays in your browser."
- `intro`: "Tap the COLOR the word is written in — not the word itself."

Rules:
- Colors (name → hex): ORANGE `#E69F00`, BLUE `#56B4E9`, GREEN `#009E73`, PINK `#CC79A7` (colorblind-friendly set; all ≥ 4.5:1 on `#111528`).
- A big word (the name of a color) is shown **in an ink color**. Player taps the answer button with the **ink** color's name. Four answer buttons in a 2×2 grid, **neutral style with text only** (labels are the 4 names, same fixed order).
- Trial `i` from `ctx.subRng('t'+i)`: draw `c` (congruence), `w` (word index), `k` (ink index). Incongruent (word ≠ ink) when `c < ratio(i)`, with `ratio(i) = i < 10 ? 0.6 : 0.8`; otherwise ink = word. If incongruent and `k === w`, use `(k+1) % 4`. Never show the same (word, ink) pair twice in a row (if equal to the previous, advance `k` by 1 mod 4 — keep the rule deterministic).
- Correct +1; wrong −1 (min 0); the next trial appears immediately; announce only a brief "Wrong" for wrong answers.
- Keyboard: keys **1–4** select the buttons.
- Guide page must say the game relies on color perception.
- Tests: `makeTrial(i, rng, prev)` — incongruent whenever it must be, never equals prev, deterministic, ratio switch at i = 10.

## G3 — Math Sprint (T2.3)

Registry: `id:'math-sprint'`, `slug:'math-sprint'`, `title:'Math Sprint'`, `icon:'➗'`, `category:'logic'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[15,30,60]`, `defaultDuration:30`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'points',tiers:[8,14,22]}`, `order:6`.
- `tagline`: "True or false? Fast mental math, one equation at a time."
- `description`: "Decide if each equation is true or false before time runs out. A free mental math sprint for quick breaks, in 15 to 60 seconds."
- `intro`: "Is the equation correct? Tap True or False. Right +1, wrong −1."

Rules:
- Show an equation `a ○ b = c` and two big buttons: **✓ True** and **✗ False** (labels include text). Correct +1, wrong −1 (min 0). Next equation immediately.
- Question `i` from `ctx.subRng('q'+i)`; difficulty by index: `i < 10`: `+`/`−` with operands 1–20 and a non-negative result; `10 ≤ i < 20`: also `×` with factors 2–9; `i ≥ 20`: `+`/`−` operands up to 50, `×` factors up to 12, `÷` exact (`b` 2–12, quotient 1–12).
- 50 % are true. A false equation shows `correct + offset`, offset ∈ {−10…−1, 1…10}; half of the false ones use |offset| ≤ 2; shown result ≥ 0 and ≠ correct.
- Use the real signs `×`, `÷`, `−`.
- Keyboard: **T**/**←** = True, **F**/**→** = False.
- Tests: for 2000 seeds/indices — the `isTrue` flag matches real arithmetic; false ones differ from the correct result; no negative numbers; division exact; deterministic.

## G4 — Pattern Echo (T2.4)

Registry: `id:'pattern-echo'`, `slug:'pattern-echo'`, `title:'Pattern Echo'`, `icon:'🔁'`, `category:'memory'`, `mood:'focus'`, `timing:'untimed'`,
`modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'rounds',tiers:[6,10,14]}`, `order:7`.
- `tagline`: "Watch the pattern, repeat it, go one step further."
- `description`: "Watch the pads light up, then repeat the sequence from memory. Each round adds one step. A free memory game for short breaks."
- `intro`: "Watch the sequence, then repeat it. Each round adds one more step."

Rules:
- 4 pads in a 2×2 grid, each with its own **color and symbol**: ▲ ● ■ ◆ (aria-labels "Pad 1 triangle" …). Pads are ≥ 96 px.
- Step `j` pad = `floor(ctx.subRng('s'+j)() * 4)`; if the previous two steps are the same pad and this one would be a third in a row, use `(pad+1) % 4`.
- Round `r` (1-based) plays the first `r + 1` steps of the sequence (round 1 = 2 steps, round 2 = 3 steps, …). Each step: lit for `stepMs(r)` then 250 ms gap, `stepMs(r) = max(350, 600 − 15·(r−1))`. Input is locked during playback; status text "Watch…" then "Your turn".
- Player repeats the sequence. Wrong pad → game over: `finish({score: completedRounds, detail: 'longest sequence <n>'})`. Completed round → short "✓", then the next round (500 ms later).
- **zen**: a wrong pad replays the current sequence; nothing is recorded; a Finish button ends it.
- Input: `click`; keyboard keys **1–4**. Never flash faster than 3×/s (guaranteed by the timings above).
- Tests: `stepMs`, `padAt(j, rng)` (no three identical in a row over 500 steps, deterministic), `sequence(len)` prefix property (sequence of length n+1 starts with sequence of length n).

## G5 — Breath Bubble (T2.5)

Registry: `id:'breath-bubble'`, `slug:'breath-bubble'`, `title:'Breath Bubble'`, `icon:'🫧'`, `category:'calm'`, `mood:'chill'`, `timing:'countdown'`,
`durations:[60]`, `defaultDuration:60`, `modes:['normal','zen']`, `score:null`, `order:8`.
- `tagline`: "A calm one-minute pause. No score, no timer pressure."
- `description`: "Take a gentle one-minute breathing pause with a growing and shrinking bubble. No score, no pressure. Free in your browser."
- `intro`: "Follow the bubble. Breathe in as it grows, out as it shrinks."

Rules:
- Cycle = **4 s "Breathe in"** (bubble grows) + **6 s "Breathe out"** (bubble shrinks) = 10 s. Text of the phase plus a countdown number (4…1 / 6…1) are always visible; the bubble is decoration.
- Only the **start** and the **end** are announced to screen readers (not every phase).
- `prefers-reduced-motion`: no scaling; show the text and numbers only.
- Timer runs 60 s (single duration → the duration selector is hidden). The core still shows the progress bar; hide the numeric time HUD for this game (use `setHud('Breaths', n)`).
- End: `timeUp()` → `finish({detail: '<n> breaths'})` where n = completed cycles. **zen**: no end until the Finish button.
- `score:null` games: no best, no tier, no share-score, no challenge link; share text becomes "I took a 1-minute breathing break on MinuteRush"; they **do** count for games-played and streak (normal mode).
- No health claims anywhere; the guide page includes "This is a relaxation game, not medical advice."
- Tests: `phaseAt(tSeconds)` → `{phase, secondsLeft}` for t = 0, 3.9, 4, 9.9, 10, 25; `breathsCompleted(t)`.

## G6 — Card Pairs (T3.1)

Registry: `id:'card-pairs'`, `slug:'card-pairs'`, `title:'Card Pairs'`, `icon:'🃏'`, `category:'memory'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[30,60]`, `defaultDuration:60`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'pairs',tiers:[6,12,20]}`, `order:9`.
- `tagline`: "Flip, match, clear the board — then do it again."
- `description`: "Match emoji pairs on a 4×4 board before time runs out. Clear it to get a new board. A free memory game for quick breaks."
- `intro`: "Flip two cards at a time and find all the pairs. Clear the board for a bonus."

Rules:
- Pool of 24 `{emoji, name}` (🍎 apple, 🍌 banana, 🍇 grapes, 🍒 cherries, 🍋 lemon, 🍉 watermelon, 🥝 kiwi, 🍑 peach, 🐶 dog, 🐱 cat, 🐼 panda, 🦊 fox, 🐸 frog, 🐙 octopus, 🦋 butterfly, 🐢 turtle, 🌵 cactus, 🌻 sunflower, 🍄 mushroom, ⭐ star, 🌙 moon, 🔥 fire, 💎 gem, 🎈 balloon).
- Board `b` (0-based): from `ctx.subRng('b'+b)` choose 8 distinct emoji, duplicate, shuffle (Fisher–Yates) → 16 cards in 4×4; cards are buttons ≥ 56 px with aria-label "Card N, face down" / "Card N, <name>".
- Flip 1st card, flip 2nd: match → both stay open, +1 point (`announce("Match")` sparingly: only on every 4th match); no match → input locked, after 700 ms (`ctx.after`) both flip back. Same card cannot be flipped twice.
- Board cleared → **+3 bonus**, announce "Board cleared. Bonus 3 points.", new board after 500 ms.
- **zen**: no timer; Finish button.
- Tests: `makeBoard(rng)` has 16 cards, 8 distinct pairs, deterministic; `resolveFlip(board, a, b)` match/no-match.

## G7 — Whack-a-Dot (T3.2)

Registry: `id:'whack-a-dot'`, `slug:'whack-a-dot'`, `title:'Whack-a-Dot'`, `icon:'🟢'`, `category:'reflex'`, `mood:'challenge'`, `timing:'countdown'`,
`durations:[15,30,60]`, `defaultDuration:30`, `modes:['normal','daily']`, `score:{direction:'higher',unit:'points',tiers:[10,18,28]}`, `order:10`.
- `tagline`: "Tap the good dots. Dodge the bad ones."
- `description`: "Tap the round green dots and avoid the red squares in this fast free reflex game. Choose 15, 30 or 60 seconds."
- `intro`: "Tap green circles (+1). Don't tap red squares with an ✕ (−2)."

Rules:
- 3×3 holes (≥ 72 px). A **good** dot = green circle with ✓; a **bad** dot = red square with ✕ (shape + symbol + aria-label).
- Ramps by elapsed game time `t` (seconds): `lifeMs(t) = max(550, 950 − 6t)`, `spawnGapMs(t) = max(350, 650 − 5t)`, `badChance(t) = min(0.35, 0.2 + 0.003t)`. Max 3 dots at once.
- Spawn `k` uses `ctx.subRng('s'+k)`: draw 1 = hole `floor(r·9)` (if occupied, take the next free hole, wrapping; if none free skip the spawn but still count `k`), draw 2 = bad if `< badChance(t)`.
- Tap good +1 (dot pops); tap bad −2 (min 0) + `vibrate(30)`; dots that expire vanish with no penalty; tapping an empty hole does nothing.
- Input: `pointerdown`. Keyboard: holes are buttons; also keys **1–9** (numpad layout: 7 8 9 / 4 5 6 / 1 2 3).
- Tests: `lifeMs`, `spawnGapMs`, `badChance` at t = 0, 10, 30, 60; `pickHole(r, occupiedSet)` never returns an occupied hole, returns null when full.

## G8 — Quick Count (T3.3)

Registry: `id:'quick-count'`, `slug:'quick-count'`, `title:'Quick Count'`, `icon:'👁️'`, `category:'logic'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[30,60]`, `defaultDuration:30`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'points',tiers:[5,9,14]}`, `order:11`.
- `tagline`: "Dots flash for a second. How many were there?"
- `description`: "Train quick estimation: dots flash briefly, then you pick how many you saw. A free counting game for short breaks."
- `intro`: "Dots flash for about a second. Then choose how many you saw."

Rules:
- Question `i` from `ctx.subRng('q'+i)`. Count `n` range by index: `i < 5`: 3–6; `5 ≤ i < 10`: 4–9; `i ≥ 10`: 6–12. Flash time: `n ≤ 6 → 1000 ms`, `7–9 → 900`, `10–12 → 800`.
- Dots are placed in a normalized box (`x,y ∈ [0,100]`) by rejection sampling with minimum distance 12 (up to 200 tries per dot, then relax the minimum by 1 and continue). Dots are circles of the same size and color.
- After the flash, hide the dots and show 4 buttons: the correct count and 3 distinct distractors from `{±1, ±2, ±3}` offsets (all ≥ 1), shuffled; layout 2×2.
- Correct +1, wrong −1 (min 0); a 300 ms blank, then the next question. During the flash, buttons are disabled and a status text reads "Look…" then "How many?".
Keyboard: keys 1–4 choose the options in display order.
Tests: countFor(i, rng) in range per index band; placeDots(n, rng) yields n points in the box with pairwise distance ≥ 11 over 500 seeds and is deterministic; makeOptions(n, rng) has 4 distinct values ≥ 1 including n.

## G9 — Sum Target (T3.4)

Registry: `id:'sum-target'`, `slug:'sum-target'`, `title:'Sum Target'`, `icon:'➕'`, `category:'logic'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[30,60]`, `defaultDuration:60`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'puzzles',tiers:[5,10,16]}`, `order:12`.
- `tagline`: "Pick the numbers that add up to the target."
- `description`: "Tap numbers whose sum matches the target before time runs out. A free quick math puzzle for short breaks."
- `intro`: "Select numbers that add up exactly to the target. Skip costs 1 point."

Rules:
- Puzzle `i` from `ctx.subRng('p'+i)`. Band by index: `i < 5`: 5 tiles of 1–9, solution uses 2 tiles; `5 ≤ i < 10`: 6 tiles of 1–12, solution uses 3; `i ≥ 10`: 6 tiles of 1–15, solution uses 3 or 4.
- Construction: pick the solution tiles' values, `target` = their sum; fill remaining tiles with random values in range; shuffle. Therefore always solvable. Target must be ≤ 40.
- UI: tiles are buttons (toggle selected, show ✓ when selected). Display "Sum: X / Target: T". When `X === T` → +1 point, next puzzle. When `X > T` → selection clears automatically with "Too high" feedback (no penalty). Buttons: **Clear** and **Skip** (Skip: −1, min 0, next puzzle).
- Keyboard: tiles are focusable buttons; keys **Backspace** = clear, **S** = skip.
- Tests: `makePuzzle(i, rng)` — a subset of tiles sums to target (brute force) over 500 seeds and all bands; target ≤ 40; tile ranges per band; deterministic.

## G10 — Stack Tower (T3.5)  *(first canvas game)*

Registry: `id:'stack-tower'`, `slug:'stack-tower'`, `title:'Stack Tower'`, `icon:'🧱'`, `category:'reflex'`, `mood:'challenge'`, `timing:'untimed'`,
`modes:['normal']`, `score:{direction:'higher',unit:'floors',tiers:[10,20,35]}`, `order:13`.
- `tagline`: "Time your tap, stack the blocks, build it high."
- `description`: "Drop sliding blocks onto the tower. Line them up well to keep the tower wide. A free one-tap stacking game."
- `intro`: "Tap to drop the moving block. Only the part that overlaps stays."

Canvas rules (apply to every canvas game): logical size **320×480**, CSS `width:100%; max-width:360px; aspect-ratio:2/3`, backing store scaled by `min(devicePixelRatio, 2)`, redraw on resize, no external images, `role="img"` + `aria-label` describing the state, a visible HUD (score) outside the canvas, loop via `ctx.frame` only.

Rules:
- Base block: width 140, height 24. Moving block starts on alternating sides (left, right, left…), same width as the top block, speed `min(360, 120 + 4·floor)` px/s, bounces at the edges.
- Drop: `overlap = intersection(moving, top)`. `overlap ≤ 0` → game over. Else new top width = overlap; floor +1, score = floors.
- **Perfect** (|offset| ≤ 3 px): snap to the top block, keep its width, show "Perfect!". After **5 perfects in a row**, regain +6 px width (max 140).
- Camera: keep the top block at ~60 % of the canvas height (instant offset when `reducedMotion`, eased otherwise).
- End: `finish({score: floors, detail: 'best streak of perfects <n>'})`.
- Input: `pointerdown` on the canvas; Space/Enter. Announce every 5 floors.
- Tests: `dropBlock(top, moving)` → `{overlap, perfect, gameOver}` for no overlap, partial, perfect and ±3/±4 px offsets; `speedFor(floor)`; width regain rule.

## G13 — Mini Sudoku 4×4 (T4.1)  *(first `elapsed` game)*

Registry: `id:'mini-sudoku'`, `slug:'mini-sudoku'`, `title:'Mini Sudoku'`, `icon:'🧩'`, `category:'logic'`, `mood:'focus'`, `timing:'elapsed'`,
`modes:['normal','daily','zen']`, `score:{direction:'lower',unit:'s',tiers:[120,75,40]}`, `order:14`.
- `tagline`: "A 4×4 Sudoku you can finish on a short break."
- `description`: "Solve a small 4×4 Sudoku in a minute or two. Fresh puzzles every round, plus a daily puzzle. Free in your browser."
- `intro`: "Fill the grid so every row, column and 2×2 box has 1–4 once."

Rules:
- Puzzle from `ctx.subRng('puzzle')`: `generateSolved(rng)` by randomized backtracking, then `makePuzzle(rng, givens = 7)`: visit cells in shuffled order, remove a cell only if `countSolutions(grid, 2) === 1`; stop at 7 givens (or when no more cells can be removed).
- UI: 4×4 grid, bold borders around the 2×2 boxes, given cells locked. Select a cell, then a number pad **1 2 3 4 / ⌫** (≥ 48 px). Conflicts (duplicate in row/col/box) are marked with a ⚠ icon + `aria-invalid`, not only color. HUD shows elapsed time (core count-up). **zen**: timer hidden, not recorded.
- Done when the grid is full and valid → `finish({score: elapsedSeconds (integer, ≥ 1)})`. No hints.
- Keyboard: arrow keys move the selection, **1–4** enter, **Backspace/Delete** erase.
- Tests: `generateSolved` valid for 50 seeds; `makePuzzle` has exactly one solution and its solution equals the generated grid for 50 seeds; given count = 7; deterministic; `isValidGrid`; `conflicts(grid)`.

## G14 — Slide 8 (T4.2)

Registry: `id:'slide-8'`, `slug:'slide-8'`, `title:'Slide 8'`, `icon:'🔲'`, `category:'logic'`, `mood:'focus'`, `timing:'untimed'`,
`modes:['normal','daily']`, `score:{direction:'lower',unit:'moves',tiers:[80,50,30]}`, `order:15`.
- `tagline`: "Slide the tiles into order in as few moves as you can."
- `description`: "A classic 3×3 sliding puzzle. Put the numbers in order with the fewest moves. Free, with a daily puzzle."
- `intro`: "Tap a tile next to the gap to slide it. Put 1–8 in order."

Rules:
- Board: array of 9, `0` = blank, solved = `[1,2,3,4,5,6,7,8,0]`. Tap a tile adjacent (orthogonal) to the blank to slide it. HUD: `setHud('Moves', n)`.
- `shuffleFromSolved(rng, steps = 80)`: random legal blank moves from the solved state, never immediately undoing the previous move; keep going (up to 400 total) until `manhattanSum(board) ≥ 8` and the board is not solved. Uses `ctx.subRng('shuffle')`. A **Restart** button resets to the same start position and move count (not recorded as a new attempt).
- Solved → `finish({score: moves})`.
- Keyboard: tiles are buttons; arrow keys slide the tile **into** the blank from that direction.
- Tests: `isSolvable` true for 200 seeds' boards; boards never solved; `manhattanSum ≥ 8`; deterministic; `isSolvable` is false for a board with two tiles swapped; `legalMoves(board)`.

## G15 — Calm Sort (T4.3)

Registry: `id:'calm-sort'`, `slug:'calm-sort'`, `title:'Calm Sort'`, `icon:'🧪'`, `category:'calm'`, `mood:'chill'`, `timing:'untimed'`,
`modes:['normal','daily']`, `score:{direction:'lower',unit:'moves',tiers:null}`, `order:16`.
- `tagline`: "Sort the colored balls into tubes. No timer, no rush."
- `description`: "A relaxing color-sorting puzzle with no timer. Pour balls between tubes until each tube holds one color. Free."
- `intro`: "Tap a tube, then another, to pour. Make every tube a single symbol."

Rules:
- 5 colors/symbols (Okabe–Ito colors with symbols: `#E69F00` ●, `#56B4E9` ▲, `#009E73` ■, `#F0E442` ◆, `#CC79A7` ★), tube capacity 4, **7 tubes** (5 filled, 2 empty). The symbol is always drawn inside the ball.
- Pour: from tube A to B allowed when A ≠ B, A not empty, B empty or `top(B) === top(A)`, and B has room. Moves all contiguous top balls of the same symbol that fit. Each successful pour = 1 move. Invalid pour → deselect with a small shake (no shake when `reducedMotion`).
- **Undo** (unlimited; undoing reduces the move counter) and **Restart**. No timer. HUD `setHud('Moves', n)`.
- Level from `ctx.subRng('level')`: shuffle the 20 balls, deal 4 per tube into 5 tubes; reject if any tube is already a full single color; verify solvable with `solve(tubes, maxNodes = 20000)`; retry up to 50 times (deterministically, from the same rng).
- Solved when every non-empty tube is full and single-symbol → `finish({score: moves})`.
- Keyboard: tubes are buttons; Enter/Space selects/pours.
- Tests: `pour` rules (each rejection case + a partial pour); `isSolved`; `makeLevel` solvable for 30 seeds and deterministic; `solve` returns a path or null.

## G16 — Odd One Out (T4.4)

Registry: `id:'odd-one-out'`, `slug:'odd-one-out'`, `title:'Odd One Out'`, `icon:'🔍'`, `category:'memory'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[30,60]`, `defaultDuration:60`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'points',tiers:[4,8,14]}`, `order:17`.
- `tagline`: "Two pictures flicker. Spot the one tile that changes."
- `description`: "Spot the single tile that changes between two flickering grids. A free visual attention game for quick breaks."
- `intro`: "The grid flickers between two versions. Tap the one tile that is different."

Rules:
- Puzzle `i` from `ctx.subRng('p'+i)`; grid size by index: `i < 3` → 4×4, `i < 7` → 5×5, else 6×6 (cells ≥ 44 px, fits 360 px).
- Each cell = `{shape: 0..2 (● ■ ▲), tone: 0..3 (four colors from the Okabe–Ito set)}`. Grid B = grid A with **exactly one** cell changed (different shape or tone). `makeOddPuzzle(size, rng)` → `{a, b, diffIndex}`.
- Display alternates A (700 ms) → blank (150 ms) → B (700 ms) → blank (150 ms)… (≈ 1.2 flicker cycles/s). With `reducedMotion`, show A and B **side by side**, static, labelled "Grid A" / "Grid B".
- Tap a cell: correct → +1, new puzzle; wrong → −1 (min 0), same puzzle continues.
- Keyboard: cells are buttons in a grid; arrow keys move focus; Enter selects.
- Tests: `makeOddPuzzle` differs in exactly one index for 500 seeds and all three sizes; `diffIndex` correct; deterministic; size by index.

## G11 — Daily Word (T4.5)

Language: English (decision D1 = `en`). Data module: `js/data/words-en.mjs`.
Registry: `id:'daily-word'`, `slug:'daily-word'`, `title:'Daily Word'`, `icon:'🔤'`, `category:'word'`, `mood:'focus'`, `timing:'untimed'`,
`modes:['daily','normal']`, `score:{direction:'lower',unit:'guesses',tiers:[5,4,3]}`, `order:18`, `data:['words-en']`.
- `tagline`: "Guess the five-letter word in six tries. One new word a day."
- `description`: "A free daily five-letter word guessing game. Six tries, one new word every day, plus unlimited practice."
- `intro`: "Guess the 5-letter word in 6 tries. Each guess shows which letters fit."
(English only — decisions D1/D2.)

Rules:
- Data module `js/data/words-en.mjs`: `export const ANSWERS` (lowercase, exactly 5 letters a–z, ≥ 500 words, common everyday words, **pre-shuffled once**) and `export const ALLOWED = new Set([...ANSWERS, ...extra])` (≥ 5000 words). **Exclude** slurs, profanity and sexual words from both lists (audience includes teenagers). License + source in `docs/DATA_SOURCES.md` (AGENTS §9).
- Daily answer: `ANSWERS[daysSinceEpoch(date) % ANSWERS.length]`. Normal mode = practice: word from `ctx.subRng('p')`, recorded as a normal best (↓ guesses).
- Feedback per letter by `scoreGuess(guess, answer)` — **two-pass algorithm** (greens first, then yellows consuming remaining letter counts). Visuals: correct = filled + ✓, present = ring + •, absent = dim; each tile has an aria-label like "A, correct".
- Input: on-screen keyboard (QWERTY) + physical keyboard (letters, Enter, Backspace). Key caps show the best known state with the same marks. A guess not in `ALLOWED` → shake + "Not in word list", no attempt used. HUD `setHud('Guess', '2/6')`.
- Win → `finish({score: guessesUsed, detail: 'solved in n/6'})`. Lose after 6 → `finish({score: 7, failed: true, detail: 'The word was <ANSWER>'})`.
- In `daily` mode a finished game is stored once per day (core); reopening shows the finished board result.
- Tests: `scoreGuess('allee','apple')` → `['correct','present','absent','absent','correct']`; `scoreGuess('apple','apple')` all correct; `scoreGuess('eerie','there')` handles duplicates (write the expected array by running the two-pass rule by hand and comment it); `dailyIndex(dateKey, len)` stable across 400 consecutive days (no out-of-range); data validity (5 letters a–z, no duplicates, ANSWERS ⊆ ALLOWED).

## G12 — Word Scramble (T4.6)

Registry: `id:'word-scramble'`, `slug:'word-scramble'`, `title:'Word Scramble'`, `icon:'🔀'`, `category:'word'`, `mood:'focus'`, `timing:'countdown'`,
`durations:[30,60]`, `defaultDuration:60`, `modes:['normal','daily','zen']`, `score:{direction:'higher',unit:'words',tiers:[4,8,12]}`, `order:19`, `data:['words-en']`.
- `tagline`: "Unscramble as many words as you can in a minute."
- `description`: "Rearrange the letters to make words before time runs out. A free word game for short breaks."
- `intro`: "Tap letters in order to spell a word. Skip any word without penalty."

Rules:
- Word `i` from `ctx.subRng('w'+i)`, picked from `WORDS_BY_LEN` (4–7 letters, common, non-offensive; same data module or a second list). Length by index: `i < 3` → 4–5, `i < 8` → 5–6, else 6–7.
- `scramble(word, rng)` returns the letters in a different order (retry up to 20 times; if all letters are identical return as is — such words must not be in the list).
- UI: letter tiles (≥ 48 px); tapping appends the letter to the answer row (tile becomes disabled); **⌫** removes the last letter, **Clear**, **Skip** (no penalty, next word). When the answer row is full: if it equals **any** word in `VALID` that uses exactly the same letters → +1 and next word; else shake + clear (no penalty).
- Keyboard: type letters (matches an unused tile), Backspace, Enter does nothing (auto-submit), Tab to Skip.
- Tests: `scramble` is a permutation and differs from the word; `acceptWord(typed, letters, VALID)` accepts the target and another valid anagram, rejects wrong letters; length-by-index bands; deterministic; data validity.

## G17 — Dodge Lane (T5.1)  *(canvas game)*

Registry: `id:'dodge-lane'`, `slug:'dodge-lane'`, `title:'Dodge Lane'`, `icon:'🚧'`, `category:'reflex'`, `mood:'challenge'`, `timing:'untimed'`,
`modes:['normal','daily']`, `score:{direction:'higher',unit:'rows',tiers:[15,30,50]}`, `order:20`.
- `tagline`: "Switch lanes. Dodge everything. Survive."
- `description`: "Tap left or right to switch between three lanes and dodge the falling blocks. A free reflex game for short breaks."
- `intro`: "Tap the left or right side to change lane and avoid the blocks."

Follow the canvas rules of G10. Logical size 300×480, 3 lanes (100 px each).

Rules:
- Player is a ▲ at the bottom (y ≈ 420). Moving one lane = 80 ms slide (instant with `reducedMotion`).
- Rows spawn on a game-time schedule: `intervalSeconds(t) = max(0.55, 1.1 − 0.012·t)`; fall speed `speed(t) = min(420, 170 + 4·t)` px/s. Row `k` from `ctx.subRng('r'+k)`: choose the **open lanes** with `nextOpenLanes(prevOpen, rng)`: open set size 2 with probability `max(0.15, 0.4 − 0.005·k)` else 1; it must contain at least one lane within **distance ≤ 1** of some lane in `prevOpen`, and at least one lane is always open. Blocks fill the other lanes.
- A row passed (its y goes below the player) = +1.
- Collision: rectangle overlap with a 6 px forgiveness inset on the player's hitbox → game over: `finish({score: rows, detail: 'survived <s> s'})`; `vibrate(80)`.
- Input: `pointerdown` on the left/right half of the canvas moves one lane left/right; keys ←/→ and A/D.
- Tests: `nextOpenLanes` — for 10000 steps from several seeds the open set is never empty and always reachable from the previous open set; `intervalSeconds`/`speed` at t = 0, 30, 60, 100; `collides`; deterministic row sequence by seed.
