const PREFIX = 'minuterush-';
function store(storage) { return storage ?? globalThis.localStorage; }
export function readInt(key, fallback = 0, storage) {
  try {
    const raw = store(storage).getItem(key);
    if (raw === null || !/^(0|[1-9]\d*)$/.test(raw)) return fallback;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : fallback;
  } catch { return fallback; }
}
export function writeInt(key, value, storage) {
  try {
    if (!Number.isSafeInteger(value) || value < 0) return false;
    store(storage).setItem(key, String(value));
    return true;
  } catch { return false; }
}
export function readJSON(key, validate, fallback, storage) {
  try {
    const raw = store(storage).getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return validate(value) ? value : fallback;
  } catch { return fallback; }
}
export function writeJSON(key, value, storage) {
  try { store(storage).setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}
export function bestKey(id, scoreVersion = 1, duration = null) {
  return `${PREFIX}best-${id}${scoreVersion > 1 ? `-v${scoreVersion}` : ''}${duration && duration !== 60 ? `-${duration}s` : ''}`;
}
export const getBest = (id, scoreVersion = 1, duration = null, storage) => readInt(bestKey(id, scoreVersion, duration), 0, storage);
export const setBest = (id, score, scoreVersion = 1, duration = null, storage) => writeInt(bestKey(id, scoreVersion, duration), score, storage);
export const getTotalGames = storage => readInt(`${PREFIX}total-games`, 0, storage);
export function incTotalGames(storage) {
  const next = getTotalGames(storage) + 1;
  writeInt(`${PREFIX}total-games`, next, storage);
  return next;
}
