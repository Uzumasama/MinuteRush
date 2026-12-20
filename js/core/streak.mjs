import { localDateKey } from './dates.mjs';
import { readJSON, writeJSON } from './storage.mjs';
export function validStreak(value) {
  if (!value || !Number.isSafeInteger(value.count) || value.count < 1 || typeof value.last !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.last)) return false;
  const date = new Date(`${value.last}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value.last;
}
export function nextStreak(previous, today) {
  if (!validStreak(previous)) return { count:1, last:today };
  if (previous.last === today) return previous;
  const gap = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${previous.last}T12:00:00Z`)) / 86400000;
  return { count: gap === 1 ? previous.count + 1 : 1, last:today };
}
export function recordStreak(date = new Date()) {
  const next = nextStreak(readJSON('minuterush-streak', validStreak, null), localDateKey(date));
  writeJSON('minuterush-streak', next);
  return next;
}
export function currentStreak(date = new Date()) {
  const value = readJSON('minuterush-streak', validStreak, null);
  if (!value) return 0;
  const today = localDateKey(date);
  const gap = (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${value.last}T12:00:00Z`)) / 86400000;
  return gap === 0 || gap === 1 ? value.count : 0;
}
