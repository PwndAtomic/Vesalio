// Generates build/icon.ico (16-256 px, PNG-compressed entries) and build/icon-256.png: the Vesalio logo.
// Design: a dark rounded tile with a cyan glow, a bold "V" with two joint heads on top and a glowing node at the vertex (same drawing as public/logo.svg).
// Pure Node.js, no external dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 24, 32, 48, 64, 128, 256];
const SS = 3; // supersampling per axis

// ---- minimal PNG encoder -------------------------------------------------
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- signed distance helpers (unit square coordinates 0..1) --------------
const mix = (a, b, t) => a + (b - a) * t;
const c01 = (v) => Math.min(1, Math.max(0, v));
const sdRoundBox = (x, y, cx, cy, hx, hy, r) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
function sdSeg(x, y, ax, ay, bx, by, r) {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = c01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}
const V = [[0.31, 0.29], [0.69, 0.29]], TIP = [0.5, 0.73];
const sdV = (x, y) => Math.min(sdSeg(x, y, V[0][0], V[0][1], TIP[0], TIP[1], 0.052), sdSeg(x, y, V[1][0], V[1][1], TIP[0], TIP[1], 0.052));

function shade(x, y) {
  const dT = sdRoundBox(x, y, 0.5, 0.5, 0.46, 0.46, 0.21);
  if (dT > 0) return [0, 0, 0, 0];
  const t = c01(x * 0.35 + y * 0.95);
  let r = mix(0.10, 0.05, t), g = mix(0.14, 0.08, t), b = mix(0.19, 0.12, t);
  const glow = c01(1 - Math.hypot((x - 0.5) / 0.62, (y - 0.62) / 0.5));
  r += 0.02 * glow; g += 0.20 * glow * glow; b += 0.24 * glow * glow;
  const rim = c01(1 + dT / 0.03);
  r += 0.10 * rim * rim; g += 0.30 * rim * rim; b += 0.34 * rim * rim;
  const spec = c01(1 - Math.hypot((x - 0.4) / 0.6, (y - 0.06) / 0.2));
  r += 0.12 * spec; g += 0.13 * spec; b += 0.14 * spec;
  const halo = c01(1 - sdCircle(x, y, TIP[0], TIP[1], 0) / 0.2);
  r += 0.05 * halo * halo; g += 0.30 * halo * halo; b += 0.34 * halo * halo;
  const dv = sdV(x, y);
  if (dv < 0) {
    const k = c01(-dv / 0.052), u = c01((y - 0.29) / 0.44);
    const a0 = [0.92, 0.98, 1.0], a1 = [0.35, 0.82, 0.88];
    r = mix(a0[0], a1[0], u) * (0.8 + 0.2 * k); g = mix(a0[1], a1[1], u) * (0.8 + 0.2 * k); b = mix(a0[2], a1[2], u) * (0.8 + 0.2 * k);
  }
  if (Math.min(sdCircle(x, y, V[0][0], V[0][1], 0.07), sdCircle(x, y, V[1][0], V[1][1], 0.07)) < 0) { r = 0.93; g = 0.99; b = 1.0; }
  if (Math.min(sdCircle(x, y, V[0][0], V[0][1], 0.03), sdCircle(x, y, V[1][0], V[1][1], 0.03)) < 0) { r = 0.10; g = 0.14; b = 0.19; }
  if (sdCircle(x, y, TIP[0], TIP[1], 0.05) < 0) { r = 0.36; g = 0.86; b = 0.93; }
  return [c01(r), c01(g), c01(b), 1];
}

function render(size) {
  const out = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let R = 0, G = 0, B = 0, Aa = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const s = shade((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size);
          R += s[0] * s[3]; G += s[1] * s[3]; B += s[2] * s[3]; Aa += s[3];
        }
      }
      const n = SS * SS, o = (py * size + px) * 4;
      const a = Aa / n;
      out[o] = a ? Math.round((R / Aa) * 255) : 0;
      out[o + 1] = a ? Math.round((G / Aa) * 255) : 0;
      out[o + 2] = a ? Math.round((B / Aa) * 255) : 0;
      out[o + 3] = Math.round(a * 255);
    }
  }
  return encodePng(size, size, out);
}

const pngs = SIZES.map((s) => ({ size: s, data: render(s) }));
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
const entries = pngs.map((p) => {
  const e = Buffer.alloc(16);
  e[0] = p.size >= 256 ? 0 : p.size; e[1] = p.size >= 256 ? 0 : p.size;
  e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
  e.writeUInt32LE(p.data.length, 8); e.writeUInt32LE(offset, 12);
  offset += p.data.length;
  return e;
});
const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon.ico'), Buffer.concat([header, ...entries, ...pngs.map((p) => p.data)]));
fs.writeFileSync(path.join(outDir, 'icon-256.png'), pngs[pngs.length - 1].data);
console.log('Icon written: build/icon.ico with sizes ' + SIZES.join(', ') + ' px');
