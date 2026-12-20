// Memory Grid
// Remember the lit tiles, then select each one before the minute ends.
// Spec: GAME_SPECS L2
import { h } from '../core/dom.mjs';

const TEXT = {
  show: 'Memorize the glowing tiles…',
  pick: 'Now tap every tile that glowed.',
  remaining: count => `Tiles to find: ${count}`,
  showAnnouncement: 'Memorize the highlighted tiles.',
  pickAnnouncement: 'The highlights are hidden. Select the tiles you remember.',
  correct: count => `Correct tile. ${count} tiles remaining.`,
  complete: 'Pattern complete. Next level.',
  wrong: 'Incorrect tile. One point deducted. Try another tile.'
};

export const logic = {
  nextLevel(level) { return Math.min(8, level + 1); },
  pickCells(level, rng) {
    const chosen = [];
    while (chosen.length < level) {
      const cell = Math.floor(rng() * 9);
      if (!chosen.includes(cell)) chosen.push(cell);
    }
    return chosen;
  }
};

export function create(ctx) {
  let level = 3, roundIndex = 0, phase = 'show', lit = [], picked = new Set(), active = false;
  function draw(announce = true) {
    const focusWasInside = ctx.root.contains(document.activeElement);
    const focusedCell = focusWasInside ? document.activeElement.dataset?.cell : null;
    const grid = h('div', { class: 'grid' });
    for (let i = 0; i < 9; i++) {
      const cell = h('button', {
        class: `cell${phase === 'show' && lit.includes(i) ? ' lit' : ''}${picked.has(i) ? ' picked' : ''}`,
        type: 'button', dataset: { cell: i }, 'aria-label': `Tile ${i + 1}`,
        disabled: phase === 'show' || picked.has(i),
        onClick: event => { if (event.isTrusted !== false) pickCell(i, cell); }
      });
      grid.append(cell);
    }
    ctx.root.replaceChildren(
      h('p', {}, phase === 'show' ? TEXT.show : TEXT.pick),
      grid,
      h('p', { class: 'notice' }, TEXT.remaining(lit.length - picked.size))
    );
    if (announce) ctx.announce(phase === 'show' ? TEXT.showAnnouncement : TEXT.pickAnnouncement);
    if (focusWasInside) {
      const same = focusedCell == null ? null : grid.querySelector(`[data-cell="${focusedCell}"]:not(:disabled)`);
      (same ?? grid.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
    }
  }
  function nextRound() {
    if (!active) return;
    phase = 'show'; picked = new Set();
    lit = logic.pickCells(level, ctx.subRng(`l${roundIndex++}`));
    draw();
    ctx.after(900, () => { if (active) { phase = 'pick'; draw(); } });
  }
  function pickCell(index, cell) {
    if (!active || phase !== 'pick' || picked.has(index)) return;
    if (lit.includes(index)) {
      picked.add(index);
      ctx.addScore(1);
      ctx.announce(TEXT.correct(lit.length - picked.size));
      if (lit.every(value => picked.has(value))) {
        ctx.announce(TEXT.complete);
        level = logic.nextLevel(level);
        ctx.after(350, nextRound);
      } else draw(false);
    } else {
      ctx.addScore(-1);
      ctx.announce(TEXT.wrong);
      cell.classList.add('wrong');
      cell.style.background = 'var(--danger)';
      ctx.after(300, () => {
        if (cell.isConnected) { cell.classList.remove('wrong'); cell.style.background = ''; }
      });
    }
  }
  return {
    start() { active = true; nextRound(); },
    pause() { active = false; },
    resume() { active = true; },
    timeUp() { ctx.finish({ score: ctx.getScore() }); },
    destroy() { active = false; ctx.root.replaceChildren(); }
  };
}
