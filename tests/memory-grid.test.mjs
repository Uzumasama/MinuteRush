import test from 'node:test';
import assert from 'node:assert/strict';
import { logic } from '../js/games/memory-grid.mjs';
import { subRng } from '../js/core/rng.mjs';

test('legacy memory levels start at three and cap at eight', () => {
  assert.equal(logic.nextLevel(3), 4);
  assert.equal(logic.nextLevel(8), 8);
});
test('memory patterns are distinct, in range, and deterministic by round index', () => {
  for (let level = 3; level <= 8; level++) {
    const first = logic.pickCells(level, subRng(42, 'l7'));
    const again = logic.pickCells(level, subRng(42, 'l7'));
    assert.deepEqual(first, again);
    assert.equal(first.length, level);
    assert.equal(new Set(first).size, level);
    assert.ok(first.every(cell => cell >= 0 && cell < 9));
  }
  assert.notDeepEqual(logic.pickCells(3, subRng(42, 'l7')), logic.pickCells(3, subRng(42, 'l8')));
});
