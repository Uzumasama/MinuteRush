import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { GAMES, validateRegistry } from '../js/registry.mjs';

test('registry is valid', () => assert.deepEqual(validateRegistry(GAMES), []));
test('only legacy countdown games may omit duration choices', () => {
  const legacy = { ...GAMES[0], durations: null, defaultDuration: null };
  assert.deepEqual(validateRegistry([legacy]), []);
  assert.ok(validateRegistry([{ ...legacy, id:'new-game' }]).some(message => message.includes('durations do not match timing')));
});
test('registry rejects duplicate IDs and invalid durations', () => {
  const entry = { id:'tap', slug:'quick-tap', title:'Quick Tap', icon:'🎯', category:'reflex', mood:'challenge', tagline:'Tap quickly', description:'Tap the target during a short round and try to score more points than you did in the previous round.', intro:'Get ready to tap.', timing:'countdown', durations:[60], defaultDuration:60, modes:['normal'], score:{direction:'higher', unit:'points', tiers:[10,20,30]}, scoreVersion:1, order:1, data:[] };
  assert.deepEqual(validateRegistry([entry]), []);
  const invalid = { ...entry, slug:'bad slug', durations:[45], defaultDuration:30, order:2 };
  const errors = validateRegistry([entry, invalid]);
  assert.ok(errors.some(message => message.includes('duplicate id')));
  assert.ok(errors.some(message => message.includes('invalid slug')));
  assert.ok(errors.some(message => message.includes('invalid durations')));
});
test('game modules import without browser globals', async () => {
  let files = [];
  try { files = await readdir(new URL('../js/games/', import.meta.url)); } catch {}
  for (const file of files.filter(name => name.endsWith('.mjs'))) {
    const module = await import(new URL(`../js/games/${file}`, import.meta.url));
    assert.equal(typeof module.create, 'function');
  }
});
