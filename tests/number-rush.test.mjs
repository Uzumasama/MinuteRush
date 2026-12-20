import test from 'node:test';
import assert from 'node:assert/strict';
import { logic } from '../js/games/number-rush.mjs';
import { subRng } from '../js/core/rng.mjs';

test('Number Rush builds five distinct numbers in 1–89 and shuffles a copy', () => {
  for (let index = 0; index < 100; index++) {
    const round = logic.makeRound(subRng(12, `r${index}`));
    assert.equal(round.answer.length, 5);
    assert.equal(new Set(round.answer).size, 5);
    assert.ok(round.answer.every(value => value >= 1 && value <= 89));
    assert.deepEqual([...round.display].sort((a,b) => a-b), round.answer);
    assert.deepEqual(round, logic.makeRound(subRng(12, `r${index}`)));
  }
});
test('Number Rush accepts only the next number in ascending order', () => {
  const answer = [2,5,11,20,83];
  assert.equal(logic.isNext(2, answer, 0), true);
  assert.equal(logic.isNext(5, answer, 0), false);
  assert.equal(logic.isNext(5, answer, 1), true);
});
