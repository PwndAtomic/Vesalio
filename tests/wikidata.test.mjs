import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePack, validateNervePack, visibleFields, refLabel, wikidataUrl, loadWikidata, loadNerves, resetWikidataCache } from '../src/renderer/wikidata.ts';

const LICENSE = 'CC0-1.0';
const item = (extra = {}) => ({ license: LICENSE, wikidata: 'Q123', ...extra });
const pack = (entries, extra = {}) => ({ license: LICENSE, entries, ...extra });
const json = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));

test('licence, Q numbers and unsafe keys are validated', () => {
  assert.equal(validatePack({ license: 'CC BY-NC', entries: {} }), null);
  const x = validatePack(pack(JSON.parse('{"__proto__":{"license":"CC0-1.0","wikidata":"Q12"},"ok":{"license":"CC0-1.0","wikidata":"Q123"},"bad":{"license":"CC0-1.0","wikidata":"https://bad"},"licensed":{"license":"CC BY-NC","wikidata":"Q12"}}')));
  assert.deepEqual(Object.keys(x.entries), ['ok']);
  assert.equal(x.entries.constructor, undefined);
  assert.equal(wikidataUrl('Q123'), 'https://www.wikidata.org/wiki/Q123');
  assert.equal(wikidataUrl('Q123/evil'), null);
});
test('empty fields are omitted, refs deduplicated and malformed Latin falls back to English', () => {
  const x = validatePack(pack({ m: item({ origin: [{ q: 'Q1', la: 'Musculus test"', en: 'test muscle' }, { q: 'Q1', en: 'duplicate' }, { q: 'invalid' }], action: [] }) }));
  const rows = visibleFields(x.entries.m);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].refs.length, 1);
  assert.equal(refLabel(rows[0].refs[0]), 'test muscle');
});
test('reverse nerve links come only from validated, unique forward links', () => {
  const x = validateNervePack(pack({ n: item({ muscles: ['m', 'm', '', '__proto__'] }), bad: item({ license: 'CC BY-NC', muscles: ['other'] }) }, { muscleNerves: { fake: ['n'] } }));
  assert.deepEqual(x.entries.n.muscles, ['m']);
  assert.deepEqual(x.muscleNerves.m, ['n']);
  assert.equal(x.muscleNerves.fake, undefined);
  assert.equal(x.muscleNerves.other, undefined);
});
test('cache shares concurrent reads and retries after a failed request', async () => {
  const old = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async () => ++calls === 1 ? new Response('', { status: 503 }) : Response.json(pack({ m: item() }));
    resetWikidataCache();
    const p = loadWikidata();
    assert.equal(p, loadWikidata());
    assert.equal(await p, null);
    assert.ok(await loadWikidata());
    assert.ok(await loadWikidata());
    assert.equal(calls, 2);
    const n = loadNerves();
    assert.equal(n, loadNerves());
    assert.ok(await n);
    assert.equal(calls, 3);
  } finally { globalThis.fetch = old; resetWikidataCache(); }
});
test('shipped data: every muscle/nerve exists, and all forward/reverse links agree and respect side', () => {
  const muscles = new Map(json('data/muscles.json').structures.map(s => [s.id, s]));
  const nerves = new Map(json('data/nerves.json').structures.map(s => [s.id, s]));
  const m = validatePack(json('public/data-wikidata/muscles.json'));
  const raw = json('public/data-wikidata/nerves.json');
  const n = validateNervePack(raw);
  assert.ok(Object.keys(m.entries).length > 0);
  assert.ok(Object.keys(n.entries).length > 0);
  for (const id of Object.keys(m.entries)) assert.ok(muscles.has(id), id);
  for (const [id, entry] of Object.entries(n.entries)) {
    assert.ok(nerves.has(id), id);
    for (const mid of entry.muscles) {
      assert.ok(muscles.has(mid), mid);
      assert.ok(raw.muscleNerves[mid]?.includes(id));
      assert.ok(n.muscleNerves[mid]?.includes(id));
      const a = nerves.get(id).side, b = muscles.get(mid).side;
      if (a && b && a !== 'median' && b !== 'median') assert.equal(a, b, id + ' -> ' + mid);
    }
  }
  for (const [mid, ids] of Object.entries(raw.muscleNerves)) for (const id of ids) assert.ok(n.entries[id]?.muscles.includes(mid));
});
