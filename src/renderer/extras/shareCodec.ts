// Compact share links. The session is rounded (4 decimals is 0.1 mm for a camera in metres), compressed with deflate and written as base64url.
// New links start with #z=, old links (#v=, plain base64 of the JSON) are still read. Where compression is not available the old format is used.
/* eslint-disable @typescript-eslint/no-explicit-any */
const w = window as any;

const round = (x: unknown): unknown => {
  if (typeof x === 'number') return Number.isInteger(x) ? x : Math.round(x * 1e4) / 1e4;
  if (Array.isArray(x)) return x.map(round);
  if (x && typeof x === 'object') {
    const o: Record<string, unknown> = {};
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

const run = async (bytes: Uint8Array, transform: any): Promise<Uint8Array> =>
  new Uint8Array(await new Response(new Blob([bytes as any]).stream().pipeThrough(transform)).arrayBuffer());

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
    let bytes = fromB64(token);
    if (kind === 'z') {
      if (!w.DecompressionStream) return null;
      bytes = await run(bytes, new w.DecompressionStream('deflate-raw'));
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
}
