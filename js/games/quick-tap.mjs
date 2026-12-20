// Quick Tap
// Tap the target for one point per hit during a 60-second round.
// Spec: GAME_SPECS L1
import { h } from '../core/dom.mjs';

const TEXT = {
  instruction: 'Tap the target! Each successful tap earns 1 point.',
  target: '＋',
  targetLabel: 'Tap target',
  milestone: points => `${points} points. Keep going!`
};

export const logic = {
  pointsAfterTap(points) { return points + 1; },
  milestone(points) { return points > 0 && points % 10 === 0; }
};

export function create(ctx) {
  const instruction = h('p', {}, TEXT.instruction);
  const target = h('button', { class: 'target', type: 'button', 'aria-label': TEXT.targetLabel }, TEXT.target);
  ctx.root.replaceChildren(instruction, target);
  let active = false;
  function tap(event) {
    if (!active || event.isTrusted === false) return;
    if (event.type === 'click' && event.detail !== 0) return;
    const points = logic.pointsAfterTap(ctx.getScore());
    ctx.setScore(points);
    if (logic.milestone(points)) ctx.announce(TEXT.milestone(points));
    if (!ctx.reducedMotion) target.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(.88)' },
      { transform: 'scale(1)' }
    ], { duration: 100 });
  }
  target.addEventListener('pointerdown', tap);
  target.addEventListener('click', tap);
  return {
    start() { active = true; },
    pause() { active = false; },
    resume() { active = true; },
    timeUp() { ctx.finish({ score: ctx.getScore() }); },
    destroy() { active = false; target.removeEventListener('pointerdown', tap); target.removeEventListener('click', tap); ctx.root.replaceChildren(); }
  };
}
