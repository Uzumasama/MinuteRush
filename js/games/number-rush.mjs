// Number Rush
// Select five shuffled numbers from smallest to largest in each round.
// Spec: GAME_SPECS L3
import { h } from '../core/dom.mjs';
import { shuffle } from '../core/rng.mjs';

const TEXT = {
  instruction: 'Tap the numbers in ascending order, starting with the smallest.',
  initial: 'Find the smallest number first.',
  correct: 'Nice! Find the next number.',
  wrong: 'Not quite — try again!',
  newRound: 'New number round. Select the numbers from smallest to largest.'
};

export const logic = {
  makeRound(rng) {
    const numbers = new Set();
    while (numbers.size < 5) numbers.add(1 + Math.floor(rng() * 89));
    const answer = [...numbers].sort((a, b) => a - b);
    return { answer, display: shuffle(rng, answer) };
  },
  isNext(number, answer, index) { return number === answer[index]; }
};

export function create(ctx) {
  let active = false, roundIndex = 0, answer = [], nextIndex = 0, feedback = null;
  function newRound() {
    if (!active) return;
    const restoreFocus = ctx.root.contains(document.activeElement);
    const round = logic.makeRound(ctx.subRng(`r${roundIndex++}`));
    answer = round.answer;
    nextIndex = 0;
    const options = h('div', { class: 'number-options' });
    feedback = h('p', { id: 'numberFeedback' }, TEXT.initial);
    for (const number of round.display) {
      const button = h('button', { class: 'number-btn', type: 'button', dataset: { number }, onClick: event => {
        if (event.isTrusted !== false) pickNumber(number, button);
      } }, String(number));
      options.append(button);
    }
    ctx.root.replaceChildren(h('p', {}, TEXT.instruction), options, feedback);
    ctx.announce(TEXT.newRound);
    if (restoreFocus) options.querySelector('button')?.focus({ preventScroll: true });
  }
  function pickNumber(number, button) {
    if (!active || button.disabled) return;
    if (logic.isNext(number, answer, nextIndex)) {
      button.disabled = true;
      ctx.addScore(1);
      nextIndex++;
      if (nextIndex === answer.length) ctx.after(250, newRound);
      else { feedback.textContent = TEXT.correct; ctx.announce(TEXT.correct); }
    } else {
      ctx.addScore(-1);
      feedback.textContent = TEXT.wrong;
      ctx.announce(TEXT.wrong);
    }
  }
  return {
    start() { active = true; newRound(); },
    pause() { active = false; },
    resume() { active = true; },
    timeUp() { ctx.finish({ score: ctx.getScore() }); },
    destroy() { active = false; ctx.root.replaceChildren(); }
  };
}
