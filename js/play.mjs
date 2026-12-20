import { GAMES } from './registry.mjs';
import { mountRunner } from './core/runner.mjs';
import { nextGame } from './core/score.mjs';
import { h } from './core/dom.mjs';

// A back-forward cache restore can bring back the DOM after the runner was destroyed.
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

const root = document.getElementById('game-root');
if (root) {
  const game = GAMES.find(entry => entry.slug === root.dataset.slug);
  if (!game) root.replaceChildren(h('p', {}, 'This game could not be found.'), h('a', { href: '/' }, 'Back to games'));
  else {
    try {
      const module = await import(`/js/games/${game.slug}.mjs`);
      mountRunner(root, game, module.create, { nextGame: nextGame(GAMES, game), duration: /^(15|30|60)$/.test(new URLSearchParams(location.search).get('d') ?? '') ? Number(new URLSearchParams(location.search).get('d')) : null, onBack: () => { location.href = '/'; } });
    } catch (error) {
      console.error('Game failed to load', error);
      root.replaceChildren(h('p', {}, 'This game could not be loaded.'), h('a', { href: '/' }, 'Back to games'));
    }
  }
}
