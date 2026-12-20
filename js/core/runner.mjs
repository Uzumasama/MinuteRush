import { h } from './dom.mjs';
import { createScheduler } from './scheduler.mjs';
import { mulberry32, randomSeed, subRng } from './rng.mjs';
import { isBetter, sanitizeScore } from './score.mjs';
import { getBest, setBest, incTotalGames } from './storage.mjs';

export function mountRunner(root, game, create, options = {}) {
  const duration = options.duration ?? game.defaultDuration ?? (game.timing === 'countdown' ? 60 : null);
  const mode = options.mode ?? 'normal';
  const seed = options.seed ?? randomSeed();
  const scheduler = createScheduler();
  let state = 'ready', instance = null, score = 0, roundStartMs = 0;
  const title = h('h2', {}, game.title);
  const timeValue = h('strong', {}, duration == null ? '0' : String(duration));
  const scoreValue = h('strong', {}, '0');
  const scoreLabel = h('span', {}, 'Score');
  const timeCell = h('div', { class: 'stat' }, h('span', {}, 'Time'), timeValue);
  const scoreCell = h('div', { class: 'stat' }, scoreLabel, scoreValue);
  const progressBar = h('div', { class: 'bar' });
  const progress = h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Time remaining', 'aria-valuemin': 0, 'aria-valuemax': duration ?? 0, 'aria-valuenow': duration ?? 0 }, progressBar);
  const area = h('div', { class: 'playarea' });
  const announcement = h('p', { id: 'gameAnnouncement', 'aria-live': 'polite' });
  const startButton = h('button', { class: 'primary', type: 'button' }, duration === 60 ? 'Start 60-second round' : 'Start');
  const backButton = h('button', { class: 'secondary', type: 'button' }, '← Back to games');
  const pauseButton = h('button', { class: 'secondary', type: 'button', hidden: true }, 'Pause');
  const resumeButton = h('button', { class: 'primary', type: 'button' }, 'Resume');
  const overlay = h('div', { class: 'pause-overlay', hidden: true }, h('h3', {}, 'Paused'), resumeButton);
  const stage = h('div', { class: 'game-stage' }, area, overlay);
  let previousFocus = null;
  root.replaceChildren(h('section', { class: 'screen active' },
    h('div', { class: 'game-head' }, title, h('div', { class: 'stats' }, timeCell, scoreCell)),
    progress, stage, announcement, h('div', { class: 'controls' }, startButton, pauseButton, backButton)));
  function ready() {
    const legacyReadyTitle = { tap: 'Ready to test your reflexes?', memory: 'Train your memory', number: 'Put your focus to the test' }[game.id] ?? game.title;
    area.replaceChildren(h('div', { 'aria-hidden': 'true', style: 'font-size:3rem' }, game.icon), h('h3', {}, legacyReadyTitle), h('p', {}, game.intro));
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
    const previous = game.score ? getBest(game.id, game.scoreVersion, duration) : 0;
    const isBest = game.score && !result.failed && finalScore != null && isBetter(game.score.direction, finalScore, previous || null);
    if (isBest) setBest(game.id, finalScore, game.scoreVersion, duration);
    incTotalGames();
    area.replaceChildren(h('div', { class: 'result' }, "Time's up!"),
      h('h3', {}, `Your score: ${finalScore ?? 0}`),
      h('p', {}, isBest ? 'New personal best! You beat your previous high score.' : 'Keep practicing and see if you can beat your personal best.'));
    announcement.textContent = `Round complete. Your ${game.title} score is ${finalScore ?? 0}.${isBest ? ' New personal best!' : ''}`;
    startButton.disabled = false; startButton.textContent = 'Play again';
  }
  function start() {
    if (state !== 'ready' && state !== 'finished') return;
    stop(); scheduler.resume(); pauseButton.hidden = false; state = 'running'; score = 0; roundStartMs = scheduler.elapsed();
    scoreValue.textContent = '0'; timeValue.textContent = String(duration ?? 0);
    progressBar.style.width = '100%'; progress.setAttribute('aria-valuenow', String(duration ?? 0));
    startButton.disabled = true; startButton.textContent = 'Round in progress…';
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
