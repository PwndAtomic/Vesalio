// Makes the PNG icons for the home screen at build time (iOS ignores SVG icons): apple-touch-icon.png (180), icon-192.png, icon-512.png and icon-maskable-512.png.
// Sources: public/icon-full.svg (full square, iOS rounds the corners itself) and public/icon-maskable.svg (glyph smaller, for Android masks).
// Uses sharp. If it is not available the build goes on without PNG icons (a warning is shown).
import fs from 'node:fs';

export async function makeIcons(out) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch (e) { console.log('::warning title=Icons::sharp is not available, no PNG icons: ' + String(e).slice(0, 120)); return 0; }
  const jobs = [
    ['icon-full.svg', 'apple-touch-icon.png', 180],
    ['icon-full.svg', 'icon-192.png', 192],
    ['icon-full.svg', 'icon-512.png', 512],
    ['icon-maskable.svg', 'icon-maskable-512.png', 512],
  ];
  let n = 0;
  for (const [src, dst, size] of jobs) {
    try {
      await sharp(fs.readFileSync('public/' + src), { density: 384 }).resize(size, size).png().toFile(out + '/' + dst);
      n++;
    } catch (e) { console.log('::warning title=Icons::' + dst + ' failed: ' + String(e).slice(0, 120)); }
  }
  return n;
}
