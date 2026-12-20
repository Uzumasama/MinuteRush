import { currentStreak } from './core/streak.mjs';
import { GAMES } from './registry.mjs';
import { getBest, getTotalGames } from './core/storage.mjs';

function refresh() {

  for (const game of GAMES) {
    const best = getBest(game.id, game.scoreVersion, game.defaultDuration);
    const element = document.getElementById(`best-${game.id}`);
    if (element) element.textContent = `Personal best: ${best}`;

  }
  document.getElementById('totalGames').textContent = String(getTotalGames());
  document.getElementById('dayStreak').textContent = String(currentStreak());
  const date = new Date();
  // Preserve the original local-midnight rotation until the daily-mode task.
  const days = Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86400000);
  const game = GAMES.find(entry => entry.id === ['tap', 'memory', 'number'][days % 3]);
  if (game) {
    document.getElementById('dailyTitle').textContent = game.title;
    const descriptions = { tap: 'Tap the target as many times as you can in 60 seconds.', memory: 'Remember the glowing tiles, then tap each one.', number: 'Tap the numbers from smallest to largest.' };
    document.getElementById('dailyDesc').textContent = descriptions[game.id];
    document.getElementById('dailyButton').href = `/play/${game.slug}`;
  }
}
refresh();
window.addEventListener('pageshow', refresh);
window.addEventListener('storage', refresh);
