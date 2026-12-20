import { GAMES } from './registry.mjs';
import { mountRunner } from './core/runner.mjs';
import { h } from './core/dom.mjs';

const root = document.getElementById('game-root');
if (root) {
  const game = GAMES.find(entry => entry.slug === root.dataset.slug);
  if (!game) root.replaceChildren(h('p', {}, 'This game could not be found.'), h('a', { href: '/' }, 'Back to games'));
  else {
    try {
      const module = await import(`/js/games/${game.slug}.mjs`);
      mountRunner(root, game, module.create, { onBack: () => { location.href = '/'; } });
    } catch (error) {
      console.error('Game failed to load', error);
      root.replaceChildren(h('p', {}, 'This game could not be loaded.'), h('a', { href: '/' }, 'Back to games'));
    }
  }
}
