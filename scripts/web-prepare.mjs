// Prepares the browser version: builds the renderer into www-web/ and copies the data, models and legal files next to it (same inputs as the iPhone build).
// Run by .github/workflows/web-pages.yml, and by the Windows app build (the desktop app packs this same folder). Set VITE_NO_AS=1 to leave Anatomy Standard out.
// Anatomy Standard: only data-as/pages.json goes into the site (a few hundred KB); the pictures come from the public repository (see src/renderer/ui/asData.ts).
// Also writes version.json (the id of this build and the app version): the page and the apps look at it every 90 seconds to find out whether there is something newer.
// Also makes the PNG icons for the iPhone home screen (scripts/make-icons.mjs).
// models/manifest.json lists the models and a fingerprint (rev) of their content: the website cache (public/sw.js) keeps the models over new versions and only fetches them again when rev changes.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { makeIcons } from './make-icons.mjs';

const clean = (s) => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');
const fail = (title, text) => { console.error(title + ': ' + text); console.log(`::error title=${title}::${clean(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`); process.exit(1); };
const OUT = 'www-web';
const BUILD_ID = (process.env.GITHUB_SHA || '').slice(0, 12) || Date.now().toString(36);
process.env.OSTEO_BUILD = BUILD_ID;

try {
  console.log('node ' + process.version + ', VITE_NO_AS=' + (process.env.VITE_NO_AS ?? '') + ', build ' + BUILD_ID);
  for (const f of ['vite.web.config.ts', 'src/renderer/index.html', 'package.json', 'app.config.json']) if (!fs.existsSync(f)) fail('file missing in the repository', f);
  const r = spawnSync('npx', ['vite', 'build', '--config', 'vite.web.config.ts'], { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', OSTEO_BUILD: BUILD_ID } });
  process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? '');
  if (r.status !== 0) fail('vite build failed', clean((r.stdout ?? '') + '\n' + (r.stderr ?? '')).trim().split('\n').slice(-25).join('\n'));

  const copyDir = (from, to, keep) => {
    if (!fs.existsSync(from)) return 0;
    let n = 0;
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name), b = path.join(to, e.name);
      if (e.isDirectory()) n += copyDir(a, b, keep);
      else if (keep(e.name)) { fs.mkdirSync(to, { recursive: true }); fs.copyFileSync(a, b); n++; }
    }
    return n;
  };
  const dataFiles = copyDir('data', OUT + '/data', (f) => f.endsWith('.json'));
  // the separate BodyParts3D model: its data files are made while the build starts (scripts/bodyparts3d-model.mjs, from ios-patch2)
  const bpFiles = copyDir('data-bp', OUT + '/data-bp', (f) => f.endsWith('.json'));
  // Anatomy Standard: the page list and terms go into the site as a fallback; pictures are read from the public data repository
  let asFiles = 0;
  if (!process.env.VITE_NO_AS && fs.existsSync('data-as/pages.json')) {
    fs.mkdirSync(OUT + '/data-as', { recursive: true });
    fs.copyFileSync('data-as/pages.json', OUT + '/data-as/pages.json');
    asFiles = 1;
  }
  // the models, and the source.json of each model folder (the Source line of the info panel reads it)
  const modelFiles = copyDir('models', OUT + '/models', (f) => f.endsWith('.glb') || f === 'source.json');
  copyDir('build/legal', OUT + '/legal', () => true);
  fs.copyFileSync('app.config.json', OUT + '/app.config.json');
  const icons = await makeIcons(OUT); // PNG icons for the home screen
  const files = [];
  let bytes = 0;
  const walk = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.glb')) { files.push(path.relative(OUT, p).split(path.sep).join('/')); bytes += fs.statSync(p).size; } } };
  if (fs.existsSync(OUT + '/models')) walk(OUT + '/models');
  fs.mkdirSync(OUT + '/models', { recursive: true });
  // fingerprint of the model files: the website cache keeps the models until this changes
  const hash = crypto.createHash('sha1');
  for (const f of [...files].sort()) { hash.update(f); hash.update(fs.readFileSync(path.join(OUT, f))); }
  const rev = hash.digest('hex').slice(0, 12);
  fs.writeFileSync(OUT + '/models/manifest.json', JSON.stringify({ files, rev }));
  fs.writeFileSync(OUT + '/.nojekyll', '');
  let appVersion = '';
  try { appVersion = String(JSON.parse(fs.readFileSync('app.config.json', 'utf8')).version || ''); } catch { /* no version in app.config.json */ }
  fs.writeFileSync(OUT + '/version.json', JSON.stringify({ build: BUILD_ID, app: appVersion, at: new Date().toISOString() }));
  // Cache local app assets and data, not the large GLBs (the existing offline download handles those).
  const offlineFiles = [];
  const offlineWalk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) offlineWalk(p);
      else {
        const f = path.relative(OUT, p).split(path.sep).join('/');
        if (!f.endsWith('.glb') && !['sw.js', 'version.json', 'offline-manifest.json', '.nojekyll', 'models/manifest.json'].includes(f)) offlineFiles.push(f);
      }
    }
  };
  offlineWalk(OUT);
  fs.writeFileSync(OUT + '/offline-manifest.json', JSON.stringify({ build: BUILD_ID, files: offlineFiles.sort() }));
  const bpModels = files.filter((f) => f.includes('bodyparts3d-set')).length;
  console.log(`Browser folder ready: ${dataFiles} data files, ${bpFiles} BodyParts3D data files, ${asFiles} Anatomy Standard file, ${files.length} models (${bpModels} BodyParts3D, ${modelFiles - files.length} source files), ${(bytes / 1048576).toFixed(0)} MB, ${icons} home-screen icons, model fingerprint ${rev}.`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Browser build\n${dataFiles} data files, ${bpFiles} BodyParts3D data files, ${files.length} models (${bpModels} BodyParts3D), ${(bytes / 1048576).toFixed(0)} MB. Anatomy Standard pages.json: ${asFiles ? 'included' : 'not included'}. Home-screen icons: ${icons}. Model fingerprint ${rev}. Build id ${BUILD_ID}, app version ${appVersion}.\n`);
  if (bytes > 900 * 1048576) fail('site too large', `The models are ${(bytes / 1048576).toFixed(0)} MB; GitHub Pages allows 1 GB for the whole site.`);
  if (files.length === 0) fail('no models', 'No .glb models found in models/.');
  const structures = fs.existsSync(OUT + '/data/skeleton.json') ? JSON.parse(fs.readFileSync(OUT + '/data/skeleton.json', 'utf8')).structures?.length ?? 0 : 0;
  if (structures === 0) fail('no structures', 'data/skeleton.json has no structures.');
} catch (e) {
  fail('web-prepare crashed', e instanceof Error ? (e.stack ?? e.message) : String(e));
}
