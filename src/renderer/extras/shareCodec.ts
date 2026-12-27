// Compact share links. The session is rounded (4 decimals is 0.1 mm for a camera in metres), compressed with deflate and written as base64url.
// New links start with #z=, old links (#v=, plain base64 of the JSON) are still read. Where compression is not available the old format is used.
/* eslint-disable @typescript-eslint/no-explicit-any */
const w = globalThis as any;
const MAX_SESSION_BYTES = 2 * 1024 * 1024;

const round = (x: unknown): unknown => {
  if (typeof x === 'number') return Number.isInteger(x) ? x : Math.round(x * 1e4) / 1e4;
  if (Array.isArray(x)) return x.map(round);
  if (x && typeof x === 'object') {
    const o: Record<string, unknown> = Object.create(null);
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) o[k] = round(v);
    return o;
  }
  return x;
};

const toB64 = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]!);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64 = (t: string): Uint8Array => {
  const b = t.replace(/-/g, '+').replace(/_/g, '/');
  const s = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

const run = async (bytes: Uint8Array, transform: any, limit = Infinity): Promise<Uint8Array> => {
  const reader = new Blob([bytes as any]).stream().pipeThrough<Uint8Array>(transform).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error('Session too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
  return out;
};

/** Returns "z=..." (compressed) or "v=..." (plain), whichever is shorter. */
export async function encodeSession(session: unknown): Promise<string> {
  const plain = new TextEncoder().encode(JSON.stringify(round(session)));
  const old = 'v=' + toB64(plain);
  if (!w.CompressionStream) return old;
  try {
    const z = 'z=' + toB64(await run(plain, new w.CompressionStream('deflate-raw')));
    return z.length < old.length ? z : old;
  } catch { return old; }
}

/** kind is "v" (plain) or "z" (compressed). Returns null for a damaged link. */
export async function decodeSession(kind: string, token: string): Promise<unknown | null> {
  try {
    if ((kind !== 'v' && kind !== 'z') || token.length > Math.ceil(MAX_SESSION_BYTES * 4 / 3) || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(token)) return null;
    let bytes = fromB64(token);
    if (kind === 'z') {
      if (!w.DecompressionStream) return null;
      bytes = await run(bytes, new w.DecompressionStream('deflate-raw'), MAX_SESSION_BYTES);
    }
    if (bytes.length > MAX_SESSION_BYTES) return null;
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { return null; }
}
