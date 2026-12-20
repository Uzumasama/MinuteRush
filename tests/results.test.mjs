import test from 'node:test';
import assert from 'node:assert/strict';
import { isBetter, tierFor, nextGame } from '../js/core/score.mjs';
test('best comparisons preserve zero and support both score directions', () => {
  assert.equal(isBetter('lower', 1, 0), false);
  assert.equal(isBetter('lower', 0, 1), true);
  assert.equal(isBetter('higher', 0, 0), false);
  assert.equal(isBetter('higher', 1, null), true);
  assert.equal(tierFor(280, { direction:'lower', tiers:[450,350,280] }), 3);
  assert.equal(tierFor(20, { direction:'higher', tiers:[10,20,30] }), 2);
  assert.equal(tierFor(15, { direction:'higher', tiers:[10,20,30] }, 30, 60), 3);
  assert.equal(tierFor(12, null), 0);
});
test('next game prefers same mood and wraps in registry order', () => {
  const a={id:'a', mood:'focus', order:1}, b={id:'b', mood:'challenge', order:2}, c={id:'c', mood:'focus', order:3};
  assert.equal(nextGame([a,b,c],a),c);
  assert.equal(nextGame([a,b,c],c),a);
  assert.equal(nextGame([a,b,c],b),c);
  assert.equal(nextGame([a],a),null);
});
