// Copies the Draco decoder files from the installed three package into public/draco/
// so the app can decode Draco-compressed models fully offline (no CDN).
import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('node_modules/three/examples/jsm/libs/draco/gltf');
const dst = path.resolve('public/draco');
if (!fs.existsSync(src)) {
  console.error('Draco decoder folder not found: ' + src + ' (run npm install first).');
  process.exit(1);
}
fs.mkdirSync(dst, { recursive: true });
for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']) {
  fs.copyFileSync(path.join(src, f), path.join(dst, f));
}
console.log('Draco decoders copied to public/draco');

// KTX2 / Basis transcoder for compressed textures
const basisSrc = path.resolve('node_modules/three/examples/jsm/libs/basis');
const basisDst = path.resolve('public/basis');
fs.mkdirSync(basisDst, { recursive: true });
for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  fs.copyFileSync(path.join(basisSrc, f), path.join(basisDst, f));
}
console.log('Basis transcoders copied to public/basis');
