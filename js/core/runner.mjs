import { recordStreak } from './streak.mjs';
import { resultText, shareResult } from './share.mjs';
import { SITE_URL } from '../config.mjs';
import { h } from './dom.mjs';
import { createScheduler } from './scheduler.mjs';
import { mulberry32, randomSeed, subRng } from './rng.mjs';
import { isBetter, sanitizeScore, tierFor } from './score.mjs';
import { getBest, setBest, incTotalGames, readJSON, writeJSON, readInt, bestKey } from './storage.mjs';

export function mountRunner(root, game, create, options = {}) {
  const settings = readJSON('minuterush-settings', value => value && typeof value === 'object' && !Array.isArray(value), {});
  const allowed = game.durations ?? [];
  const requested = options.duration ?? null;
  const remembered = settings.lastDuration?.[game.id];
  let duration = allowed.includes(requested) ? requested : allowed.includes(remembered) ? remembered : game.defaultDuration;

  const mode = options.mode ?? 'normal';
  const seed = options.seed ?? randomSeed();
  const scheduler = createScheduler();
  let state = 'ready', instance = null, score = 0, roundStartMs = 0;
  const title = h('h2', {}, game.title);
  const timeValue = h('strong', {}, duration == null ? '0' : String(duration));
  const introText = h('p', {}, game.intro.replace('60 seconds', `${duration} seconds`));
  const scoreValue = h('strong', {}, '0');
  const scoreLabel = h('span', {}, 'Score');
  const timeCell = h('div', { class: 'stat' }, h('span', {}, 'Time'), timeValue);
  const scoreCell = h('div', { class: 'stat' }, scoreLabel, scoreValue);
  const progressBar = h('div', { class: 'bar' });
  const progress = h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Time remaining', 'aria-valuemin': 0, 'aria-valuemax': duration ?? 0, 'aria-valuenow': duration ?? 0 }, progressBar);
  const area = h('div', { class: 'playarea' });
  const announcement = h('p', { id: 'gameAnnouncement', 'aria-live': 'polite' });
  const startButton = h('button', { class: 'primary', type: 'button' }, duration ? `Start ${duration}-second round` : 'Start');
  const backButton = h('button', { class: 'secondary', type: 'button' }, '← Back to games');
  const nextButton = h('a', { class: 'secondary', hidden: true }, 'Next game');
  const pauseButton = h('button', { class: 'secondary', type: 'button', hidden: true }, 'Pause');
  const resumeButton = h('button', { class: 'primary', type: 'button' }, 'Resume');
  const overlay = h('div', { class: 'pause-overlay', hidden: true }, h('h3', {}, 'Paused'), resumeButton);
  const stage = h('div', { class: 'game-stage' }, area, overlay);
  let previousFocus = null;
  const durationControls = h('div', { class: 'duration-controls', role: 'group', 'aria-label': 'Round duration', hidden: !allowed.length });
  const durationButtons = allowed.map(seconds => h('button', {
    type: 'button', class: 'secondary', 'aria-pressed': String(seconds === duration),
    onClick() {
      if (state !== 'ready') return;
      duration = seconds;
      introText.textContent = game.intro.replace('60 seconds', `${duration} seconds`);
      durationButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(allowed[index] === duration)));
      timeValue.textContent = String(duration);
      progress.setAttribute('aria-valuemax', String(duration));
      progress.setAttribute('aria-valuenow', String(duration));
      startButton.textContent = `Start ${duration}-second round`;
    }
  }, `${seconds} s`));
  durationControls.append(...durationButtons);

  root.replaceChildren(h('section', { class: 'screen active' },
    h('div', { class: 'game-head' }, title, h('div', { class: 'stats' }, timeCell, scoreCell)),
    progress, durationControls, stage, announcement, h('div', { class: 'controls' }, startButton, pauseButton, nextButton, backButton)));
  function ready() {
    const legacyReadyTitle = { tap: 'Ready to test your reflexes?', memory: 'Train your memory', number: 'Put your focus to the test' }[game.id] ?? game.title;
    area.replaceChildren(h('div', { 'aria-hidden': 'true', style: 'font-size:3rem' }, game.icon), h('h3', {}, legacyReadyTitle), introText);
    announcement.textContent = `${game.title} selected. Choose ${startButton.textContent} when ready.`;
  }
  function elapsed() { return (scheduler.elapsed() - roundStartMs) / 1000; }
  function timeLeft() { return duration == null ? null : Math.max(0, duration - elapsed()); }
  function stop() { scheduler.clearAll(); instance?.destroy?.(); instance = null; }
  function finish(result = {}) {
    if (state !== 'running') return;
    const finalScore = sanitizeScore(result.score ?? score);
    state = 'finished';
    pauseButton.hidden = true;
    stop();
    const previous = game.score ? readInt(bestKey(game.id, game.scoreVersion, duration), null) : null;
    const valid = finalScore != null && !result.failed;
    const isBest = game.score && valid && isBetter(game.score.direction, finalScore, previous);
    if (isBest) setBest(game.id, finalScore, game.scoreVersion, duration);
    incTotalGames();
    if (mode === 'normal' || mode === 'daily') recordStreak();
    const heading = h('h3', { class: 'result', tabindex: '-1' }, game.score ? (valid ? "Time's up!" : 'Round finished') : 'Round complete!');
    const content = [heading];
    if (game.score) {
      content.push(h('p', {}, `Your score: ${finalScore ?? '—'} ${game.score.unit}`));
      content.push(h('p', {}, `Previous best: ${previous == null ? '—' : `${previous} ${game.score.unit}`}`));
      if (isBest) content.push(h('p', {}, 'New best!'));
      if (!valid) content.push(h('p', {}, 'This result was not recorded as a best.'));
      const tier = valid ? tierFor(finalScore, game.score, duration, game.defaultDuration) : 0;
      if (tier) content.push(h('p', { class: 'tier-badge' }, ['', '🥉 Bronze', '🥈 Silver', '🥇 Gold'][tier]));
    } else content.push(h('p', {}, 'Thanks for taking a moment to play.'));
    if (duration != null) content.push(h('p', {}, `${duration} s`));
    if (typeof result.detail === 'string') content.push(h('p', {}, result.detail));
    const shareArea = h('div');
    const shareButton = h('button', { class:'secondary', type:'button', onClick() {
      const tier = valid ? tierFor(finalScore, game.score, duration, game.defaultDuration) : 0;
      shareResult(resultText(game, valid ? finalScore : null, tier, `${SITE_URL}/play/${game.slug}`), shareArea);
    } }, 'Share result');
    content.push(shareButton, shareArea);
    area.replaceChildren(...content);
    const next = options.nextGame;
    nextButton.hidden = !next;
    if (next) nextButton.href = `/play/${next.slug}`;
    announcement.textContent = game.score ? `Round complete. Your ${game.title} score is ${finalScore ?? 'unavailable'} ${game.score.unit}.${isBest ? ' New best!' : ''}` : 'Round complete!';
    startButton.disabled = false; startButton.textContent = 'Play again';
    heading.focus({ preventScroll: true });
  }

  function start() {
    if (state !== 'ready' && state !== 'finished') return;
    stop(); scheduler.resume(); pauseButton.hidden = false; state = 'running'; score = 0; roundStartMs = scheduler.elapsed();
    scoreValue.textContent = '0'; timeValue.textContent = String(duration ?? 0);
    progressBar.style.width = '100%'; progress.setAttribute('aria-valuenow', String(duration ?? 0));
    startButton.disabled = true; startButton.textContent = 'Round in progress…';
    nextButton.hidden = true;
    durationControls.hidden = true;
    if (allowed.length) {
      const latest = readJSON('minuterush-settings', value => value && typeof value === 'object' && !Array.isArray(value), {});
      writeJSON('minuterush-settings', { ...latest, lastDuration: { ...latest.lastDuration, [game.id]: duration } });
    }
    area.replaceChildren();
    announcement.textContent = `${game.title} round started.${duration ? ` You have ${duration} seconds.` : ''}`;
    const rng = mulberry32(seed);
    const ctx = {
      root: area, mode, duration, seed, rng, subRng: key => subRng(seed, key),
      setScore(value) { if (Number.isFinite(value)) { score = Math.max(0, Math.trunc(value)); scoreValue.textContent = String(score); } },
      addScore(value) { ctx.setScore(score + value); }, getScore: () => score,
      setHud(label, value) { scoreLabel.textContent = String(label); scoreValue.textContent = String(value); },
      finish, announce(message) { announcement.textContent = String(message); },
      vibrate(pattern) { if (globalThis.navigator?.vibrate) navigator.vibrate(pattern); },
      after: scheduler.after, every: scheduler.every, frame: scheduler.frame,
      elapsed, timeLeft,
      reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    };
    try { instance = create(ctx); instance.start(); }
    catch (error) { stop(); state = 'finished'; area.replaceChildren(h('p', {}, 'Could not start this game.')); startButton.disabled = false; throw error; }
    scheduler.frame(() => {
      if (duration != null) {
        const left = timeLeft();
        timeValue.textContent = String(Math.ceil(left));
        progressBar.style.width = `${left / duration * 100}%`;
        progress.setAttribute('aria-valuenow', String(Math.ceil(left)));
        if (left <= 0) { instance?.timeUp?.(); if (state === 'running') finish({ score }); }
      } else timeValue.textContent = String(Math.floor(elapsed()));
    });
  }
  function pause() {
    if (state !== 'running') return;
    state = 'paused'; scheduler.pause(); instance?.pause?.();
    previousFocus = document.activeElement;
    area.inert = true; overlay.hidden = false; pauseButton.hidden = true;
    announcement.textContent = 'Paused. Choose Resume when ready.';
    resumeButton.focus({ preventScroll: true });
  }
  function resume() {
    if (state !== 'paused' || document.hidden) return;
    state = 'running'; scheduler.resume(); instance?.resume?.();
    area.inert = false; overlay.hidden = true; pauseButton.hidden = false;
    announcement.textContent = 'Round resumed.';
    (previousFocus?.isConnected && !previousFocus.disabled ? previousFocus : pauseButton).focus({ preventScroll: true });
  }
  function onVisibility() { if (document.hidden) pause(); }
  function onKey(event) {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.isTrusted === false) return;
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      if (state !== 'running' && state !== 'paused') return;
      event.preventDefault();
      if (state === 'running') pause(); else resume();
    }
  }
  function destroy() {
    if (state === 'destroyed') return;
    state = 'destroyed'; stop();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', pause);
    document.removeEventListener('keydown', onKey);
    root.replaceChildren();
  }
  pauseButton.addEventListener('click', pause);
  resumeButton.addEventListener('click', resume);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', pause);
  document.addEventListener('keydown', onKey);
  startButton.addEventListener('click', start);
  backButton.addEventListener('click', () => { destroy(); options.onBack?.(); });
  ready();
  return { start, pause, resume, finish, destroy, get state() { return state; } };
}
