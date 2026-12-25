// Build-time only: downloads the official license texts into LICENSES/. The app itself never uses the network.
// Failures are not fatal: a "<name>.URL.txt" file with the official link is written instead.
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';

const force = process.argv.includes('--force');
const dir = path.join(process.cwd(), 'LICENSES');
fs.mkdirSync(dir, { recursive: true });

const LIST = [
  ['CC-BY-SA-4.0.txt', ['https://creativecommons.org/licenses/by-sa/4.0/legalcode.txt'], 'https://creativecommons.org/licenses/by-sa/4.0/legalcode'],
  ['CC-BY-SA-3.0.txt', ['https://creativecommons.org/licenses/by-sa/3.0/legalcode.txt'], 'https://creativecommons.org/licenses/by-sa/3.0/legalcode'],
  ['CC-BY-4.0.txt', ['https://creativecommons.org/licenses/by/4.0/legalcode.txt'], 'https://creativecommons.org/licenses/by/4.0/legalcode'],
  ['CC-BY-SA-2.1-JP.txt', ['https://creativecommons.org/licenses/by-sa/2.1/jp/legalcode.en', 'https://creativecommons.org/licenses/by-sa/2.1/jp/legalcode.ja'], 'https://creativecommons.org/licenses/by-sa/2.1/jp/'],
  ['OFL-1.1.txt', ['https://raw.githubusercontent.com/rsms/inter/master/LICENSE.txt'], 'https://openfontlicense.org/'],
];

function get(url, hops = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'user-agent': 'Vesalio-build' }, timeout: 20000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 5) { res.resume(); resolve(get(new URL(res.headers.location, url).toString(), hops + 1)); return; }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const toText = (body) => (/<html/i.test(body.slice(0, 2000))
  ? body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\n{3,}/g, '\n\n').trim()
  : body.trim());

let ok = 0, failed = 0;
for (const [file, urls, official] of LIST) {
  const target = path.join(dir, file);
  if (fs.existsSync(target) && !force) { ok++; continue; }
  let done = false;
  for (const url of urls) {
    try {
      const text = toText(await get(url));
      if (text.length < 1500) throw new Error('answer too short');
      fs.writeFileSync(target, `Source: ${url}\nDownloaded at build time by scripts/fetch-licenses.mjs\n\n${text}\n`);
      fs.rmSync(path.join(dir, file.replace(/\.txt$/, '.URL.txt')), { force: true });
      done = true; ok++; console.log(`downloaded ${file}`);
      break;
    } catch (e) { console.warn(`WARNING: ${file} from ${url}: ${e.message}`); }
  }
  if (!done) { failed++; fs.writeFileSync(path.join(dir, file.replace(/\.txt$/, '.URL.txt')), `The license text could not be downloaded during the build.\nRead it here: ${official}\n`); }
}
console.log(`LICENSES: ${ok} present, ${failed} replaced by a link file`);
