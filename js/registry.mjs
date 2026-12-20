export const GAMES = [{
  id: 'tap',
  slug: 'quick-tap',
  title: 'Quick Tap',
  icon: '🎯',
  category: 'reflex',
  mood: 'challenge',
  tagline: 'Tap the target as many times as you can before the 60-second timer runs out.',
  description: 'Take a one-minute break with quick, free browser mini-games. Test your reflexes, memory, and number skills with MinuteRush.',
  intro: 'Tap the target as many times as you can in 60 seconds.',
  timing: 'countdown',
  durations: [15, 30, 60],
  defaultDuration: 60,
  modes: ['normal'],
  score: { direction: 'higher', unit: 'points', tiers: null },
  scoreVersion: 1,
  order: 1,
  data: []
}, {
  id: 'memory',
  slug: 'memory-grid',
  title: 'Memory Grid',
  icon: '🧠',
  category: 'memory',
  mood: 'focus',
  tagline: 'Memorize the glowing tiles, then tap the ones you remember.',
  description: 'Take a one-minute break with quick, free browser mini-games. Test your reflexes, memory, and number skills with MinuteRush.',
  intro: 'Remember the glowing tiles, then tap the same positions.',
  timing: 'countdown',
  durations: [15, 30, 60],
  defaultDuration: 60,
  modes: ['normal'],
  score: { direction: 'higher', unit: 'points', tiers: null },
  scoreVersion: 1,
  order: 2,
  data: []
}, {
  id: 'number',
  slug: 'number-rush',
  title: 'Number Rush',
  icon: '🔢',
  category: 'logic',
  mood: 'focus',
  tagline: 'Tap the numbers in ascending order, from smallest to largest.',
  description: 'Take a one-minute break with quick, free browser mini-games. Test your reflexes, memory, and number skills with MinuteRush.',
  intro: 'Tap the numbers in ascending order. Correct picks earn points; mistakes cost one point.',
  timing: 'countdown',
  durations: [15, 30, 60],
  defaultDuration: 60,
  modes: ['normal'],
  score: { direction: 'higher', unit: 'points', tiers: null },
  scoreVersion: 1,
  order: 3,
  data: []
}];

export function validateRegistry(games) {
  const errors = [];
  if (!Array.isArray(games)) return ['Registry must be an array'];
  const ids = new Set(), slugs = new Set(), orders = new Set();
  let previousOrder = -Infinity;
  for (const [index, game] of games.entries()) {
    const at = `Game ${index + 1}`;
    const required = ['id','slug','title','icon','category','mood','tagline','description','intro','timing','durations','defaultDuration','modes','score','scoreVersion','order','data'];
    for (const key of required) if (!(key in game)) errors.push(`${at}: missing ${key}`);
    for (const key of ['id','slug']) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game[key] ?? '')) errors.push(`${at}: invalid ${key}`);
    }
    for (const [key, seen] of [['id',ids],['slug',slugs],['order',orders]]) {
      if (seen.has(game[key])) errors.push(`${at}: duplicate ${key}`);
      seen.add(game[key]);
    }
    if (!Number.isInteger(game.order) || game.order < 1) errors.push(`${at}: invalid order`);
    if (game.order <= previousOrder) errors.push(`${at}: order must ascend`);
    previousOrder = game.order;
    if (typeof game.title !== 'string' || !game.title.trim()) errors.push(`${at}: invalid title`);
    if (typeof game.icon !== 'string' || [...game.icon].length < 1 || [...game.icon].length > 2) errors.push(`${at}: invalid icon`);
    for (const [key, min, max] of [['tagline',1,90],['description',70,160],['intro',1,140]]) {
      if (typeof game[key] !== 'string' || game[key].length < min || game[key].length > max) errors.push(`${at}: invalid ${key} length`);
    }
    if (!['reflex','memory','logic','word','calm'].includes(game.category)) errors.push(`${at}: invalid category`);
    if (!['challenge','focus','chill'].includes(game.mood)) errors.push(`${at}: invalid mood`);
    if (!['countdown','elapsed','untimed'].includes(game.timing)) errors.push(`${at}: invalid timing`);
    const countdown = game.timing === 'countdown';
    const legacyCountdown = countdown && ['tap','memory','number'].includes(game.id) && game.durations === null && game.defaultDuration === null;
    if (!legacyCountdown && countdown !== (Array.isArray(game.durations) && game.durations.length > 0)) errors.push(`${at}: durations do not match timing`);
    if (countdown && !legacyCountdown) {
      if (!Array.isArray(game.durations) || !game.durations.length || new Set(game.durations).size !== game.durations.length || game.durations.some(n => ![15,30,60].includes(n))) errors.push(`${at}: invalid durations`);
      if (!Array.isArray(game.durations) || !game.durations.includes(game.defaultDuration)) errors.push(`${at}: invalid defaultDuration`);
    } else if (game.durations !== null || game.defaultDuration !== null) errors.push(`${at}: non-countdown duration must be null`);
    if (!Array.isArray(game.modes) || !game.modes.length || new Set(game.modes).size !== game.modes.length || game.modes.some(n => !['normal','daily','zen'].includes(n))) errors.push(`${at}: invalid modes`);
    if (game.score !== null) {
      if (!game.score || !['higher','lower'].includes(game.score.direction) || typeof game.score.unit !== 'string' || !game.score.unit) errors.push(`${at}: invalid score`);
      const tiers = game.score?.tiers;
      if (tiers !== null && (!Array.isArray(tiers) || tiers.length !== 3 || tiers.some(n => !Number.isFinite(n) || n <= 0) || tiers.some((n,i) => i && (game.score.direction === 'lower' ? n >= tiers[i-1] : n <= tiers[i-1])))) errors.push(`${at}: invalid tiers`);
    }
    if (!Number.isInteger(game.scoreVersion) || game.scoreVersion < 1) errors.push(`${at}: invalid scoreVersion`);
    if (!Array.isArray(game.data) || game.data.some(n => typeof n !== 'string')) errors.push(`${at}: invalid data`);
  }
  return errors;
}
