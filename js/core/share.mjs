import { h } from './dom.mjs';
export function resultText(game, score, tier, url) {
  const parts = [`MinuteRush ⚡ ${game.title}`];
  if (game.score && score != null) parts.push(`— ${score} ${game.score.unit}`);
  if (tier) parts.push(['','🥉','🥈','🥇'][tier]);
  return `${parts.join(' ')}\n${url}`;
}
export async function shareResult(text, root) {
  const status = h('p', { role:'status' });
  root.replaceChildren(status);
  if (navigator.share) {
    try { await navigator.share({ text }); return; }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied!';
  } catch {
    const field = h('textarea', { readonly:true, 'aria-label':'Copy this text' }, text);
    root.replaceChildren(h('p', {}, 'Copy this text'), field);
    field.focus(); field.select();
  }
}
