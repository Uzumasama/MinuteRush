import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, hashString, subRng, shuffle } from '../js/core/rng.mjs';
import { createScheduler } from '../js/core/scheduler.mjs';
import { isBetter, tierFor, sanitizeScore } from '../js/core/score.mjs';
import { bestKey, getBest, setBest, getTotalGames, incTotalGames, readJSON, readInt } from '../js/core/storage.mjs';
import { localDateKey, daysSinceEpoch } from '../js/core/dates.mjs';

test('random sequences are deterministic and keyed sequences independent', () => {
  const first = mulberry32(42), second = mulberry32(42);
  assert.deepEqual(Array.from({length: 4}, () => first()), Array.from({length: 4}, () => second()));
  assert.equal(hashString('abc'), 440920331);
  const a = subRng(17, 'q7'), b = subRng(17, 'q7'), c = subRng(17, 'q8');
  assert.equal(a(), b());
  assert.notEqual(subRng(17, 'q7')(), c());
  const source = [1,2,3,4,5];
  const result = shuffle(mulberry32(3), source);
  assert.deepEqual([...result].sort(), source);
  assert.deepEqual(source, [1,2,3,4,5]);
});

test('scheduler freezes timers and frames on pause and clears jobs', () => {
  let clock = 0, queue = [];
  const scheduler = createScheduler({ now: () => clock, raf: fn => { queue.push(fn); } });
  const events = [];
  scheduler.after(100, () => events.push('after'));
  scheduler.every(70, () => events.push('every'));
  scheduler.frame(dt => events.push(dt));
  const advance = ms => { clock += ms; const pending = queue; queue = []; pending.forEach(fn => fn()); };
  advance(40);
  assert.equal(scheduler.elapsed(), 40);
  scheduler.pause(); advance(1000);
  assert.equal(scheduler.elapsed(), 40);
  scheduler.resume(); advance(30);
  assert.equal(events.includes('every'), true);
  advance(30);
  assert.equal(events.includes('after'), true);
  assert.ok(events.filter(x => typeof x === 'number').every(x => x <= 0.05));
  scheduler.clearAll();
  assert.equal(scheduler.activeCount, 0);
});

test('score helpers handle directions, scaled tiers, and invalid scores', () => {
  assert.equal(isBetter('higher', 8, 7), true);
  assert.equal(isBetter('lower', 8, 7), false);
  assert.equal(tierFor(20, { direction: 'higher', tiers: [10,20,30] }, 30, 60), 3);
  assert.equal(tierFor(6, { direction: 'lower', tiers: [10,8,6] }), 3);
  assert.equal(tierFor(0, null), 0);
  assert.equal(sanitizeScore(99999), 99999);
  for (const invalid of [NaN, Infinity, 2.4, -1, 100000, '4']) assert.equal(sanitizeScore(invalid), null);
});

test('storage retains legacy keys, rejects corrupt values, survives failures', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  assert.equal(bestKey('tap', 1, 60), 'minuterush-best-tap');
  assert.equal(bestKey('tap', 2, 15), 'minuterush-best-tap-v2-15s');
  setBest('tap', 12, 1, 60, storage);
  assert.equal(getBest('tap', 1, 60, storage), 12);
  data.set('minuterush-best-tap', '-4');
  assert.equal(getBest('tap', 1, 60, storage), 0);
  data.set('minuterush-total-games', 'oops');
  assert.equal(incTotalGames(storage), 1);
  assert.equal(getTotalGames(storage), 1);
  data.set('json', '{');
  assert.deepEqual(readJSON('json', Array.isArray, [], storage), []);
  data.set('json', '{}');
  assert.deepEqual(readJSON('json', Array.isArray, [], storage), []);
  const broken = { getItem() { throw Error(); }, setItem() { throw Error(); } };
  assert.equal(readInt('x', 7, broken), 7);
  assert.equal(setBest('tap', 8, 1, 60, broken), false);
});

test('calendar day math ignores DST length', () => {
  const before = new Date('2024-03-09T12:00:00-05:00');
  const after = new Date('2024-03-11T12:00:00-04:00');
  assert.equal(daysSinceEpoch(after) - daysSinceEpoch(before), 2);
  assert.match(localDateKey(before), /^\d{4}-\d{2}-\d{2}$/);
});

test('repeated scheduler pauses preserve delayed work without leaking jobs', () => {
  let clock = 0, pending = [];
  const scheduler = createScheduler({ now: () => clock, raf: fn => pending.push(fn) });
  let fired = 0;
  scheduler.after(900, () => fired++);
  const step = ms => { clock += ms; const batch = pending; pending = []; batch.forEach(fn => fn()); };
  step(300);
  for (let i = 0; i < 3; i++) {
    scheduler.pause(); step(60000);
    assert.equal(fired, 0);
    assert.equal(scheduler.activeCount, 1);
    scheduler.resume(); step(100);
  }
  step(299); assert.equal(fired, 0);
  step(1); assert.equal(fired, 1);
  assert.equal(scheduler.activeCount, 0);
  assert.equal(scheduler.elapsed(), 900);
  scheduler.every(100, () => fired++);
  scheduler.frame(() => {});
  scheduler.pause(); scheduler.clearAll();
  assert.equal(scheduler.activeCount, 0);
  scheduler.resume(); step(1000);
  assert.equal(fired, 1);
});

test('duration records stay separate and 60 seconds retains the legacy record', () => {
  const data = new Map([['minuterush-best-tap', '42']]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  setBest('tap', 10, 1, 15, storage);
  setBest('tap', 20, 1, 30, storage);
  assert.equal(getBest('tap', 1, 15, storage), 10);
  assert.equal(getBest('tap', 1, 30, storage), 20);
  assert.equal(getBest('tap', 1, 60, storage), 42);
  setBest('tap', 50, 1, 60, storage);
  assert.equal(data.get('minuterush-best-tap'), '50');
});
