import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { encodeSession, decodeSession } from '../src/renderer/extras/shareCodec.ts';

test('share links round-trip (including Unicode and rounding)', async () => {
  const value = { position: [1.234567, 0, -2.189999], label: 'spier é' };
  const encoded = await encodeSession(value);
  assert.deepEqual(await decodeSession(encoded[0], encoded.slice(2)), { position: [1.2346, 0, -2.19], label: 'spier é' });
  assert.deepEqual(await decodeSession('v', Buffer.from(JSON.stringify(value)).toString('base64url')), value);
});
test('invalid format, invalid JSON and oversized links are rejected', async () => {
  assert.equal(await decodeSession('x', 'e30'), null);
  assert.equal(await decodeSession('v', '***'), null);
  assert.equal(await decodeSession('v', 'YQ'), null);
  assert.equal(await decodeSession('v', 'A'.repeat(3_000_000)), null);
  const bomb = deflateRawSync(JSON.stringify('a'.repeat(2_100_000))).toString('base64url');
  assert.equal(await decodeSession('z', bomb), null);
});
