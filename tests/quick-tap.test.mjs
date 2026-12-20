import test from 'node:test';
import assert from 'node:assert/strict';
import { logic, create } from '../js/games/quick-tap.mjs';

test('Quick Tap awards exactly one point per hit and announces every tenth', () => {
  assert.equal(logic.pointsAfterTap(0), 1);
  assert.equal(logic.pointsAfterTap(9), 10);
  assert.equal(logic.milestone(9), false);
  assert.equal(logic.milestone(10), true);
  assert.equal(logic.milestone(20), true);
  assert.equal(logic.milestone(0), false);
  assert.equal(typeof create, 'function');
});
