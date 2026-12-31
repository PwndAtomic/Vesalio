// Gives every guide, region and structure page (learn/, nl/anatomie/, anatomy/) the same header, footer, tokens and type as the landing page:
// the landing header with theme switch, language link and "Open 3D atlas" button, public/landing.css, and public/site-ui.css (page layout, cards, motion).
// The landing pages themselves only get site-ui.css and site-ui.js (preview picture layout, scroll animation).
// Runs after the pages are written and only when the landing page is built (VESALIO_LANDING=1), because it needs landing.css. Pages it does not recognise are left as they are.
import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['learn', 'nl/anatomie', 'anatomy'];
const T = {
  en: { skip: 'Skip to content', main: 'Main navigation', explore: 'Explore anatomy', study: 'Study tools', how: 'How it works', down: 'Downloads', open: 'Open 3D atlas', guides: 'Anatomy guides', theme: 'Change theme' },
  nl: { skip: 'Naar de inhoud', main: 'Hoofdnavigatie', explore: 'Anatomie verkennen', study: 'Studiehulp', how: 'Zo werkt het', down: 'Downloads', open: 'Open 3D-atlas', guides: 'Anatomiegidsen', theme: 'Thema wijzigen' },
};
const THEME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path class="moon" d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2z"/><path class="sun" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>';

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name === 'index.html') out.push(p);
  }
}

const baseOf = (html) => (html.match(/<link rel="icon" href="([^"]*?)favicon\.svg"/) || [])[1];

function landing(html) {
  if (!html.includes('data-vesalio-landing') || html.includes('site-ui.css')) return null;
  const base = baseOf(html) ?? (html.match(/href="([^"]*?)landing\.css"/) || [])[1];
  if (!base) return null;
  return html.replace('</head>', () => '<link rel="stylesheet" href="' + base + 'site-ui.css"><script src="' + base + 'site-ui.js" defer></script></head>');
}

function subpage(html) {
  if (html.includes('data-vesalio-chrome')) return null;
  const base = baseOf(html);
  const style = html.match(/<style>(@font-face[\s\S]*?)<\/style>/);
  const header = html.match(/<header>([\s\S]*?)<\/header>/);
  const footer = html.match(/<footer>([\s\S]*?)<\/footer>/);
  if (!base || !style || !header || !footer || !html.includes('<main>') || !html.includes('<body>')) return null;
  const lang = (html.match(/<html lang="(nl|en)"/) || [, 'en'])[1];
  const nl = lang === 'nl';
  const t = T[lang];
  const font = (style[1].match(/@font-face\{[^}]*\}/) || [''])[0];
  const fontUrl = (font.match(/url\("([^"]+)"\)/) || [])[1];
  const alt = header[1].match(/<a href="([^"]+)"[^>]*\blang="(?:nl|en)"[^>]*>([^<]*)<\/a>/);
  const home = nl ? base + 'nl/' : base;
  const guides = nl ? base + 'nl/anatomie/' : base + 'learn/';
  const headerHtml = '<header class="site-header"><nav class="wrap site-nav" aria-label="' + t.main + '"><a class="brand" href="' + home + '"><img src="' + base + 'favicon.svg" width="35" height="35" alt=""><span>Anatavio</span></a>'
    + '<div class="nav-links"><a href="' + home + '#explore">' + t.explore + '</a><a href="' + home + '#study">' + t.study + '</a><a href="' + home + '#how">' + t.how + '</a><a href="' + home + '#downloads">' + t.down + '</a></div>'
    + '<div class="nav-actions"><button type="button" class="theme-toggle" data-theme-toggle aria-label="' + t.theme + '">' + THEME_ICON + '</button>'
    + (alt ? '<a class="language" lang="' + (nl ? 'en' : 'nl') + '" href="' + alt[1] + '">' + alt[2] + '</a>' : '')
    + '<a class="button small primary" href="' + base + 'app/">' + t.open + ' <span aria-hidden="true">\u2197</span></a></div></nav></header>';
  const paragraphs = (footer[1].match(/<p>[\s\S]*?<\/p>/g) || []).join('');
  const rest = footer[1].replace(/<p>[\s\S]*?<\/p>/g, '').trim();
  const footerHtml = '<footer class="wrap site-footer"><a class="brand" href="' + home + '"><img src="' + base + 'favicon.svg" width="30" height="30" alt=""><span>Anatavio</span></a><div class="foot-text">' + paragraphs + '</div>'
    + '<div><a href="' + guides + '">' + t.guides + '</a>' + rest + '<a href="' + home + '#downloads">' + t.down + '</a><a href="' + base + 'app/">' + t.open + '</a><a href="https://github.com/PwndAtomic/Vesalio">GitHub \u2197</a></div></footer>';
  const head = '<meta name="theme-color" content="#fafafb"><script src="' + base + 'landing-theme.js"></script>'
    + (fontUrl ? '<link rel="preload" as="font" type="font/woff2" crossorigin href="' + fontUrl + '">' : '')
    + '<link rel="stylesheet" href="' + base + 'landing.css"><link rel="stylesheet" href="' + base + 'site-ui.css"><script src="' + base + 'site-ui.js" defer></script>';
  return html
    .replace(/<style>@font-face[\s\S]*?<\/style>/, () => '<style>' + font + '</style>')
    .replace('</head>', () => head + '</head>')
    .replace('<body>', () => '<body data-vesalio-chrome><a class="skip" href="#main">' + t.skip + '</a>')
    .replace(/<header>[\s\S]*?<\/header>/, () => headerHtml)
    .replace('<main>', () => '<main id="main" class="wrap page">')
    .replace(/<footer>[\s\S]*?<\/footer>/, () => footerHtml);
}

export function applySiteChrome(root) {
  if (!fs.existsSync(path.join(root, 'landing.css'))) { console.log('Site chrome: landing.css is not in the build, pages left as they are'); return; }
  let pages = 0, landings = 0;
  const files = [];
  for (const r of ROOTS) walk(path.join(root, r), files);
  for (const f of files) {
    const html = fs.readFileSync(f, 'utf8');
    const out = subpage(html);
    if (out) { fs.writeFileSync(f, out); pages++; }
  }
  for (const f of [path.join(root, 'index.html'), path.join(root, 'nl', 'index.html')]) {
    if (!fs.existsSync(f)) continue;
    const out = landing(fs.readFileSync(f, 'utf8'));
    if (out) { fs.writeFileSync(f, out); landings++; }
  }
  console.log('Site chrome: ' + pages + ' guide pages and ' + landings + ' landing pages updated');
}
