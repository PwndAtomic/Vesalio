import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyPartsAvailable } from '../src/renderer/extras/modelSwitch.ts';

test('model picker rejects missing or HTML fallback data and retries, then verifies the skeleton file', async () => {
  const old = globalThis.fetch;
  try {
    let calls = 0;
    globalThis.fetch = async (path) => { calls++; return path.includes('data-bp') ? new Response('<html>fallback</html>') : Response.json({ files: [] }); };
    assert.equal(await bodyPartsAvailable(), false);
    globalThis.fetch = async (path) => { calls++; return path.includes('data-bp') ? Response.json({ layers: [{ id: 'skeleton', modelFolder: 'bodyparts3d-set', modelFile: 'skeleton.glb' }] }) : Response.json({ files: [] }); };
    assert.equal(await bodyPartsAvailable(), false);
    globalThis.fetch = async (path) => { calls++; return path.includes('data-bp') ? Response.json({ layers: [{ id: 'skeleton', modelFolder: 'bodyparts3d-set', modelFile: 'skeleton.glb' }] }) : Response.json({ files: ['models/bodyparts3d-set/skeleton.glb'] }); };
    assert.equal(await bodyPartsAvailable(), true);
    assert.equal(await bodyPartsAvailable(), true);
    assert.equal(calls, 6);
  } finally { globalThis.fetch = old; }
});
