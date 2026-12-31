// Prepares the browser version: builds the renderer into www-web/ and copies the data, models and legal files next to it (same inputs as the iPhone build).
// Run by .github/workflows/web-pages.yml, and by the Windows app build (the desktop app packs this same folder). Set VITE_NO_AS=1 to leave Anatomy Standard out.
// Anatomy Standard: only data-as/pages.json goes into the site (a few hundred KB); the pictures come from the public repository (see src/renderer/ui/asData.ts).
// Also writes version.json (the id of this build and the app version): the page and the apps look at it every 90 seconds to find out whether there is something newer.
// Also makes the PNG icons for the iPhone home screen (scripts/make-icons.mjs).
// models/manifest.json lists the models and a fingerprint of the content of EACH model (revs) plus one for all together (rev, kept for older readers): the website cache (public/sw.js) keeps every model over new versions and only fetches a model again when its own fingerprint changes.
// The BodyParts3D models are made by the renderer build as plain meshes; right after it they are compressed with Meshopt (scripts/compress-bp3d.mjs, switch off with BP3D_COMPRESS=0), so the fingerprints are those of the compressed files.
// In the public repository scripts/compress-bp3d.mjs is not there (the export compresses the models beforehand): the build then says so and uses the models as they are.
// MODEL_BASE (environment variable, an https address such as https://vesalio-models.pages.dev/): the models are NOT left in www-web/ but moved to www-models/ (ready to be published on that address, with a _headers file that allows
// the site to fetch them), and the list in models/manifest.json gets that address as "base". The page then loads the models from there (src/renderer/ios/osteoShim.ts, public/sw.js, scripts/web-patch13.mjs for the content policy).
// Without MODEL_BASE nothing changes: the models stay next to the page. The Windows app and the size report build without MODEL_BASE.
// public/site-chrome.mjs runs last: it gives the guide, region and structure pages the header, footer and styling of the landing page (only when the landing page is built; a failure there is a warning and never stops the build).
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { makeIcons } from './make-icons.mjs';
import { prepareSeo } from '../public/seo-build.mjs';
import { prepareLanding } from '../public/landing-build.mjs';
import { getLatestDownloads } from '../public/landing-downloads.mjs';

const clean = (s) => String(s ?? '').replace(/\x1b\[[0-9;]*m/g, '');
const fail = (title, text) => { console.error(title + ': ' + text); console.log(`::error title=${title}::${clean(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`); process.exit(1); };
const OUT = 'www-web';
const MODELS_OUT = 'www-models';
const BUILD_ID = (process.env.GITHUB_SHA || '').slice(0, 12) || Date.now().toString(36);
process.env.OSTEO_BUILD = BUILD_ID;

/** The address of the model host with a closing slash, '' when the models stay next to the page. */
function modelBase(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  let u = null;
  try { u = new URL(text); } catch { /* not an address */ }
  if (!u || u.protocol !== 'https:' || u.search || u.hash) fail('MODEL_BASE is not valid', `"${text}" must be an https address without ? or #, for example https://vesalio-models.pages.dev/`);
  return u.origin + (u.pathname.endsWith('/') ? u.pathname : u.pathname + '/');
}

try {
  console.log('node ' + process.version + ', VITE_NO_AS=' + (process.env.VITE_NO_AS ?? '') + ', build ' + BUILD_ID);
  const base = modelBase(process.env.MODEL_BASE);
  for (const f of ['vite.web.config.ts', 'src/renderer/index.html', 'package.json', 'app.config.json']) if (!fs.existsSync(f)) fail('file missing in the repository', f);
  const r = spawnSync('npx', ['vite', 'build', '--config', 'vite.web.config.ts'], { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', OSTEO_BUILD: BUILD_ID } });
  process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? '');
  if (r.status !== 0) fail('vite build failed', clean((r.stdout ?? '') + '\n' + (r.stderr ?? '')).trim().split('\n').slice(-25).join('\n'));

  // Allow the opt-in HRA reference in the built app, after all existing CSP patches.
  const appHtml = path.join(OUT, 'index.html');
  if (fs.existsSync(appHtml)) {
    const html = fs.readFileSync(appHtml, 'utf8');
    const policy = html.replace(/connect-src[^;]*;/, (directive) =>
      directive.includes('https://cdn.humanatlas.io') ? directive : directive.slice(0, -1) + ' https://cdn.humanatlas.io;')
      .replace(/img-src[^;]*;/, (directive) => {
        const hosts = ['https://upload.wikimedia.org', 'https://commons.wikimedia.org'].filter(host => !directive.includes(host));
        return directive.slice(0,-1) + (hosts.length ? ' ' + hosts.join(' ') : '') + ';';
      });
    fs.writeFileSync(appHtml, policy);
  }

  // the BodyParts3D models were just made as plain meshes: compress them before they are copied and fingerprinted (a failure keeps the plain file)
  if (fs.existsSync('scripts/compress-bp3d.mjs')) {
    const c = spawnSync(process.execPath, ['scripts/compress-bp3d.mjs', 'models/bodyparts3d-set'], { stdio: 'inherit' });
    if (c.status !== 0) console.log('::warning title=BodyParts3D compression::compress-bp3d.mjs ended with code ' + String(c.status) + '; the models stay as they are');
  } else {
    console.log('::notice title=BodyParts3D compression::scripts/compress-bp3d.mjs is not in this tree: the models are used as they are (the public export compresses them beforehand)');
  }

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
  // fingerprint of EACH model file (the website cache keeps a model until its own fingerprint changes), and one over all of them
  const revs = {};
  const hash = crypto.createHash('sha1');
  for (const f of [...files].sort()) {
    const h = crypto.createHash('sha1').update(fs.readFileSync(path.join(OUT, f))).digest('hex').slice(0, 12);
    revs[f] = h;
    hash.update(f); hash.update(h);
  }
  const rev = hash.digest('hex').slice(0, 12);
  // models on their own host: the .glb files move to www-models/ (same paths), with the headers that let the site fetch them from there
  if (base) {
    fs.rmSync(MODELS_OUT, { recursive: true, force: true });
    for (const f of files) {
      const to = path.join(MODELS_OUT, f);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(path.join(OUT, f), to);
    }
    const allow = String(process.env.MODEL_ALLOW_ORIGIN || '*').trim();
    fs.writeFileSync(path.join(MODELS_OUT, '_headers'), `/*\n  Access-Control-Allow-Origin: ${allow}\n  Access-Control-Allow-Methods: GET, HEAD, OPTIONS\n  Cross-Origin-Resource-Policy: cross-origin\n  X-Content-Type-Options: nosniff\n`);
  }
  fs.writeFileSync(OUT + '/models/manifest.json', JSON.stringify(base ? { files, rev, revs, base } : { files, rev, revs }));
  fs.writeFileSync(OUT + '/.nojekyll', '');
  let appVersion = '';
  try { appVersion = String(JSON.parse(fs.readFileSync('app.config.json', 'utf8')).version || ''); } catch { /* no version in app.config.json */ }
  fs.writeFileSync(OUT + '/version.json', JSON.stringify({ build: BUILD_ID, app: appVersion, at: new Date().toISOString() }));
  prepareSeo(OUT);
  // Public model assets are read-only and need CORS for both site origins. Prepare static deployment metadata only for the hosted website.
  if (base) {
    const pages = spawnSync(process.execPath, [path.join(OUT, 'pages-deploy.mjs')], {stdio: 'inherit'});
    if (pages.status !== 0) fail('Pages preflight failed', 'Check the deployment files and Cloudflare limits.');
  }
  if (process.env.VESALIO_LANDING === '1') prepareLanding(OUT, process.env.SITE_CANONICAL, await getLatestDownloads());
  else for (const asset of ['landing-art','landing.js','landing.css','landing-build.mjs','landing-downloads.mjs','landing-theme.js']) fs.rmSync(path.join(OUT,asset), { recursive:true, force:true });
  try { const { applySiteChrome } = await import('../public/site-chrome.mjs'); applySiteChrome(OUT); } catch (e) { console.log('::warning title=Site chrome::' + clean(e instanceof Error ? e.message : String(e)).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')); }
  if (process.env.VESALIO_LANDING === '1') {
    const sitemap = fs.readFileSync(path.join(OUT,'sitemap.xml'),'utf8');
    const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m=>new URL(m[1]));
    if (!urls.length || new Set(urls.map(url=>url.href)).size !== urls.length) fail('Sitemap', 'Empty or duplicate URLs');
    const home = urls[0];
    for (const url of urls) {
      if (url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) fail('Sitemap scope',url.href);
      const target = path.join(OUT,url.pathname.slice(home.pathname.length),'index.html');
      if (!fs.existsSync(target)) fail('Sitemap destination missing',url.href);
    }
    console.log('Verified '+urls.length+' sitemap destinations.');
  }
  const bpModels = files.filter((f) => f.includes('bodyparts3d-set')).length;
  const where = base ? `, models moved to ${MODELS_OUT}/ for ${base}` : '';
  console.log(`Browser folder ready: ${dataFiles} data files, ${bpFiles} BodyParts3D data files, ${asFiles} Anatomy Standard file, ${files.length} models (${bpModels} BodyParts3D, ${modelFiles - files.length} source files), ${(bytes / 1048576).toFixed(0)} MB of models${where}, ${icons} home-screen icons, model fingerprint ${rev} (${Object.keys(revs).length} separate fingerprints).`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Browser build\n${dataFiles} data files, ${bpFiles} BodyParts3D data files, ${files.length} models (${bpModels} BodyParts3D), ${(bytes / 1048576).toFixed(0)} MB${base ? ' (on ' + base + ', not in the site)' : ''}. Anatomy Standard pages.json: ${asFiles ? 'included' : 'not included'}. Home-screen icons: ${icons}. Model fingerprint ${rev}, with a separate fingerprint for each of the ${Object.keys(revs).length} models. Build id ${BUILD_ID}, app version ${appVersion}.\n`);
  if (!base && bytes > 900 * 1048576) fail('site too large', `The models are ${(bytes / 1048576).toFixed(0)} MB; GitHub Pages allows 1 GB for the whole site.`);
  if (files.length === 0) fail('no models', 'No .glb models found in models/.');
  const structures = fs.existsSync(OUT + '/data/skeleton.json') ? JSON.parse(fs.readFileSync(OUT + '/data/skeleton.json', 'utf8')).structures?.length ?? 0 : 0;
  if (structures === 0) fail('no structures', 'data/skeleton.json has no structures.');
} catch (e) {
  fail('web-prepare crashed', e instanceof Error ? (e.stack ?? e.message) : String(e));
}
