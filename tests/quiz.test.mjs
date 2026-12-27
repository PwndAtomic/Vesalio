import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({ entryPoints: ['src/renderer/quiz/answerCheck.ts'], bundle: true, write: false, platform: 'node', format: 'esm' });
const { NameIndex, checkAnswer, buildHint } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const structure = (id, latin, dutch = '') => ({ id, latin, dutch, dutchSynonyms: [], layer: 'muscles' });
test('untranslated structures are not mistaken for left/right twins', () => {
  const a = structure('1', 'Musculus brachialis');
  const b = structure('2', 'Musculus brachioradialis');
  const twin = structure('3', 'Musculus brachialis dexter');
  const names = new NameIndex([a, b, twin]).nameSetFor(a);
  assert.ok(names.others.includes('musculus brachioradialis'));
  assert.ok(!names.others.includes('musculus brachialis'));
  assert.equal(checkAnswer('Musculus brachioradialis', names, 'latin').correct, false);
  assert.equal(checkAnswer('Musculus brachialis dexter', names, 'latin').correct, true);
  assert.equal(buildHint('', 1).text, '');
});
