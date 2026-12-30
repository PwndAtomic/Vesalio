// Prepare and validate the already-built static website for either GitHub Pages or Cloudflare Pages.
// Run from any directory; assets are next to this file.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const canonical = process.env.SITE_CANONICAL || 'https://pwndatomic.github.io/Vesalio/';
if (!['https://pwndatomic.github.io/Vesalio/', 'https://vesalio.pages.dev/'].includes(canonical)) throw Error('Invalid SITE_CANONICAL');
const file = name => path.join(root,name);
const required = ['index.html','sw.js','manifest.webmanifest','version.json','models/manifest.json','data/skeleton.json','data-bp/skeleton.json','migration.html','migration.js','icon-192.png','icon-512.png'];
for (const name of required) if (!fs.statSync(file(name)).isFile()) throw Error('Missing '+name);
const manifest = JSON.parse(fs.readFileSync(file('models/manifest.json'),'utf8'));
if (!manifest.base || !manifest.files?.length) throw Error('External model manifest is required for Pages');
const modelOrigin = new URL(manifest.base).origin;
let html = fs.readFileSync(file('index.html'),'utf8');
if (!html.includes(modelOrigin)) throw Error('Model host missing from Content-Security-Policy');
html = html.replace(/\s*<!-- vesalio-seo:start -->[\s\S]*?<!-- vesalio-seo:end -->/g,'');
html = html.replace(/<title>[^<]*<\/title>/,'<title>Vesalio – Free 3D Anatomy Atlas &amp; Quizzes</title>');
const description = 'Explore human anatomy in interactive 3D. Study bones, muscles, nerves and organs with quizzes and flashcards. Free, no account or ads.';
const metadata = [
  '<meta name="description" content="'+description+'">',
  '<link rel="canonical" href="'+canonical+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:title" content="Vesalio – Free 3D Anatomy Atlas &amp; Quizzes">',
  '<meta property="og:description" content="'+description+'">',
  '<meta property="og:url" content="'+canonical+'">',
  '<meta property="og:image" content="'+canonical+'icon-512.png">',
  '<meta name="twitter:card" content="summary">',
].join('\n    ');
html = html.replace('</head>','    <!-- vesalio-seo:start -->\n    '+metadata+'\n    <!-- vesalio-seo:end -->\n  </head>');
fs.writeFileSync(file('index.html'),html);
fs.writeFileSync(file('sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+canonical+'</loc></url></urlset>\n');
fs.writeFileSync(file('robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+canonical+'sitemap.xml\n');
fs.writeFileSync(file('_headers'),'/sw.js\n  Cache-Control: no-cache\n/version.json\n  Cache-Control: no-store\n/models/manifest.json\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n/\n  Cache-Control: no-cache\n/migration.html\n  X-Robots-Tag: noindex\n');
let count=0,bytes=0,max=0;
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(e.name==='.git')continue;const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.isFile()){const n=fs.statSync(p).size;count++;bytes+=n;max=Math.max(max,n);if(n>25*1024*1024)throw Error('Pages file exceeds 25 MiB: '+p);}}}
walk(root);
if(count>20000)throw Error('Pages exceeds 20,000 files');
console.log('Pages ready: '+count+' files, '+(bytes/1048576).toFixed(2)+' MiB, largest '+(max/1048576).toFixed(2)+' MiB; models: '+manifest.base);
