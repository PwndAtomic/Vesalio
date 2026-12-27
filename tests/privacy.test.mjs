import test from 'node:test';
import assert from 'node:assert/strict';
import { statsEnabled } from '../src/renderer/profile.ts';
test('usage statistics require explicit permission', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    let saved = null;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => saved } });
    assert.equal(statsEnabled(), false);
    saved = '0'; assert.equal(statsEnabled(), false);
    saved = '1'; assert.equal(statsEnabled(), true);
    saved = 'unexpected'; assert.equal(statsEnabled(), false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
