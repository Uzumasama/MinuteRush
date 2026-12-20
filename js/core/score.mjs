export function isBetter(direction, score, best) {
  return best == null || (direction === 'lower' ? score < best : score > best);
}
export function tierFor(score, scoreMeta, duration = null, defaultDuration = null) {
  if (!scoreMeta?.tiers || score == null) return 0;
  const scale = duration && defaultDuration ? duration / defaultDuration : 1;
  return scoreMeta.tiers.reduce((tier, limit, index) => {
    const threshold = Math.max(1, Math.round(limit * scale));
    return (scoreMeta.direction === 'lower' ? score <= threshold : score >= threshold) ? index + 1 : tier;
  }, 0);
}
export function sanitizeScore(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 99999 ? value : null;
}

export function nextGame(games, current) {
  const others = games.filter(game => game.id !== current.id).sort((a, b) => a.order - b.order);
  const sameMood = others.filter(game => game.mood === current.mood);
  const candidates = sameMood.length ? sameMood : others;
  return candidates.find(game => game.order > current.order) ?? candidates[0] ?? null;
}
