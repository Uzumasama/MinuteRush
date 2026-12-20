import test from 'node:test';
import assert from 'node:assert/strict';
import { nextStreak, validStreak } from '../js/core/streak.mjs';
import { resultText } from '../js/core/share.mjs';
test('streak handles same day, consecutive dates, gaps and corrupt data', () => {
  const old = {count:3,last:'2026-12-19'};
  assert.deepEqual(nextStreak(old,'2026-12-19'),old);
  assert.deepEqual(nextStreak(old,'2026-12-20'),{count:4,last:'2026-12-20'});
  assert.deepEqual(nextStreak(old,'2026-12-21'),{count:1,last:'2026-12-21'});
  for (const value of [null,{}, {count:-1,last:'2026-12-19'}, {count:4,last:'2026-02-30'}]) {
    assert.equal(validStreak(value),false);
    assert.equal(nextStreak(value,'2026-12-20').count,1);
  }
  assert.deepEqual(nextStreak({count:2,last:'2026-12-31'},'2027-01-01'),{count:3,last:'2027-01-01'});
});
test('share text omits missing score and tier', () => {
  assert.equal(resultText({title:'Quick Tap',score:{unit:'points'}},12,2,'https://example.test'), 'MinuteRush ⚡ Quick Tap — 12 points 🥈\nhttps://example.test');
  assert.equal(resultText({title:'Calm',score:null},null,0,'https://example.test'), 'MinuteRush ⚡ Calm\nhttps://example.test');
});
