import fs from 'node:fs';
import path from 'node:path';
import { renderDownloads, VERIFIED_DOWNLOADS } from './landing-downloads.mjs';

const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json = v => JSON.stringify(v).replace(/</g,'\\u003c');
const BASE = 'https://pwndatomic.github.io/Vesalio/';
const content = {
 en: {
  nav:['Explore anatomy','Study tools','How it works'], open:'Open 3D atlas', lang:'Nederlands',
  eyebrow:'Free · Open anatomy education',
  h1:'Learn human anatomy in 3D.', lead:'Explore the human body layer by layer. Rotate anatomical models, isolate structures, find their names and practise with quizzes and flashcards — all in your browser.',
  cta:'Start exploring', second:'Browse anatomy guides', tags:['No account required','Mobile, tablet & desktop','English and Dutch'],
  preview:'Explore the layers', previewNote:'Preview of the actual anatomical models', openLayer:'Explore this system in 3D',
  layers:[['skeleton','Skeleton','Explore bones, joints and landmarks.'],['muscles','Muscles','See superficial and deep muscle structures.'],['nerves','Nerves','Follow the course of nerves through the body.']],
  exploreTitle:'Explore the human body', exploreLead:'Choose a system or anatomical region. Each guide links directly to the interactive model.',
  systems:[['skeletal-system','Skeleton','Bones, joints and anatomical landmarks.'],['muscular-system','Muscles','Muscle groups, attachments and movement.'],['nervous-system','Nervous system','Peripheral nerves and nervous structures.'],['vascular-system','Blood vessels','Arteries, veins and their paths.'],['organs','Organs','Internal organs and spatial relationships.']],
  regions:['Head & neck','Upper limb','Thorax, abdomen & pelvis','Lower limb'],
  searchTitle:'Looking for a specific structure?', searchLabel:'Search anatomy', searchPlaceholder:'e.g. femur, median nerve, heart', search:'Search in 3D',
  studyTitle:'Study your way', studyLead:'Go from exploring a structure to recognising it without labels.',
  study:[['quiz','Practice quizzes','Identify structures, practise terminology and review answers.'],['flash','Flashcards','Repeat difficult structures and build a revision routine.'],['guides','Anatomy guides','Read individual descriptions and open the model at the relevant structure.']],
  demoTitle:'Try a quick anatomy question', question:'Which bone connects the sternum to the scapula?', options:['Humerus','Clavicle','Radius'], correct:'Correct. The clavicle connects the sternum and scapula.', incorrect:'Not quite. The clavicle connects the sternum and scapula.', tryQuiz:'Start a full quiz',
  howTitle:'From discovery to understanding', steps:[['Explore','Rotate the body, zoom in, choose layers or isolate a structure.'],['Inspect','Read Latin and translated names, anatomical information and available relationships.'],['Practise','Use quizzes, flashcards and study material to revise your knowledge.']],
  toolsTitle:'A complete anatomical workspace', tools:['3D anatomy and multiple model sets','Layer visibility, isolation and transparency','Cross-sections and exploded views','Nerve maps and study material','Move and inspect individual parts','Personal progress, saved views and sharing'],
  faqTitle:'Questions about Anatavio', faqs:[['Is Anatavio free?','Yes. The web atlas and study tools are free to use; there is no account requirement.'],['Does it work on a phone or tablet?','Yes. The interface adapts to touch screens. Modern browsers with WebGL support are recommended.'],['Can I use the atlas offline?','The atlas offers offline storage for models. Open the atlas and use its offline options while connected.'],['Where are my notes and progress stored?','Study data is saved locally in your browser. Export a backup from Settings before clearing your browser data or switching devices.'],['Can I use it for medical diagnosis?','No. Anatavio is an educational anatomy resource. Models may be simplified or incomplete. Use approved course materials and clinical references.']],
  finalTitle:'See anatomy from every angle.', finalLead:'Open the interactive atlas and discover how anatomical structures fit together.', credits:'Models include Z-Anatomy and BodyParts3D. Credits and licenses are available in the atlas.', footer:'Educational use only. Not a medical device.', browse:'View all anatomy structures'
 },
 nl: {
  nav:['Ontdek anatomie','Studeren','Hoe het werkt'], open:'Open 3D-atlas', lang:'English',
  eyebrow:'Gratis · Open anatomieonderwijs',
  h1:'Leer menselijke anatomie in 3D.', lead:'Ontdek het menselijk lichaam laag voor laag. Draai modellen, isoleer structuren, zoek hun namen en oefen met quizzen en flashcards — rechtstreeks in je browser.',
  cta:'Begin met verkennen', second:'Bekijk anatomiegidsen', tags:['Geen account nodig','Mobiel, tablet en pc','Nederlands en Engels'],
  preview:'Ontdek de lagen', previewNote:'Voorbeeld van de echte anatomische modellen', openLayer:'Bekijk dit systeem in 3D',
  layers:[['skeleton','Skelet','Ontdek botten, gewrichten en oriëntatiepunten.'],['muscles','Spieren','Bekijk oppervlakkige en diepe spierstructuren.'],['nerves','Zenuwen','Volg het verloop van zenuwen door het lichaam.']],
  exploreTitle:'Ontdek het menselijk lichaam', exploreLead:'Kies een systeem of lichaamsregio. Elke gids verwijst rechtstreeks naar het interactieve model.',
  systems:[['skeletal-system','Skelet','Botten, gewrichten en anatomische oriëntatiepunten.'],['muscular-system','Spieren','Spiergroepen, aanhechtingen en beweging.'],['nervous-system','Zenuwstelsel','Perifere zenuwen en zenuwstructuren.'],['vascular-system','Bloedvaten','Arteriën, venen en hun verloop.'],['organs','Organen','Inwendige organen en ruimtelijke relaties.']],
  regions:['Hoofd en hals','Bovenste lidmaat','Thorax, buik en bekken','Onderste lidmaat'],
  searchTitle:'Zoek je een specifieke structuur?', searchLabel:'Zoek anatomie', searchPlaceholder:'bv. femur, nervus medianus, hart', search:'Zoek in 3D',
  studyTitle:'Studeer op jouw manier', studyLead:'Ga van een structuur verkennen naar herkennen zonder labels.',
  study:[['quiz','Oefenquizzen','Herken structuren, oefen terminologie en bekijk je antwoorden.'],['flash','Flashcards','Herhaal moeilijke structuren en bouw een studieroutine op.'],['guides','Anatomiegidsen','Lees individuele beschrijvingen en open het model bij de juiste structuur.']],
  demoTitle:'Probeer een korte anatomievraag', question:'Welk bot verbindt het borstbeen met het schouderblad?', options:['Humerus','Clavicula','Radius'], correct:'Juist. De clavicula verbindt het borstbeen en het schouderblad.', incorrect:'Niet helemaal. De clavicula verbindt het borstbeen en het schouderblad.', tryQuiz:'Start een volledige quiz',
  howTitle:'Van ontdekken naar begrijpen', steps:[['Verken','Draai het lichaam, zoom in, kies lagen of isoleer een structuur.'],['Bestudeer','Lees Latijnse en vertaalde namen, anatomische informatie en beschikbare relaties.'],['Oefen','Gebruik quizzen, flashcards en studiemateriaal om je kennis te herhalen.']],
  toolsTitle:'Een complete anatomische werkruimte', tools:['3D-anatomie en meerdere modelsets','Laagzichtbaarheid, isolatie en transparantie','Doorsneden en exploded views','Zenuwkaarten en leermateriaal','Afzonderlijke delen verplaatsen en inspecteren','Persoonlijke voortgang, weergaven en delen'],
  faqTitle:'Vragen over Anatavio', faqs:[['Is Anatavio gratis?','Ja. De webatlas en studiefuncties zijn gratis te gebruiken, zonder verplicht account.'],['Werkt het op een telefoon of tablet?','Ja. De bediening past zich aan touchscreens aan. Een moderne browser met WebGL-ondersteuning is aanbevolen.'],['Kan ik Anatavio offline gebruiken?','De atlas biedt offline opslag voor modellen. Open de atlas en kies de offline-opties terwijl je verbonden bent.'],['Waar worden mijn notities en voortgang opgeslagen?','Studiegegevens worden lokaal in je browser bewaard. Exporteer een back-up via Instellingen voordat je browsergegevens wist of van toestel wisselt.'],['Kan ik dit voor medische diagnoses gebruiken?','Nee. Anatavio is bedoeld voor anatomieonderwijs. Modellen kunnen vereenvoudigd of onvolledig zijn. Gebruik goedgekeurde cursusmaterialen en klinische bronnen.']],
  finalTitle:'Bekijk anatomie vanuit elke hoek.', finalLead:'Open de interactieve atlas en ontdek hoe anatomische structuren samenhangen.', credits:'Modellen omvatten Z-Anatomy en BodyParts3D. Bronnen en licenties staan in de atlas.', footer:'Alleen voor onderwijs. Geen medisch hulpmiddel.', browse:'Alle anatomische structuren bekijken'
 }
};
const regionIds=['head-neck','upper-limb','trunk','lower-limb'];
const iconPaths = {
 skeleton:'M9 3a3 3 0 1 0-5 3l12 12a3 3 0 1 0 4 3 3 3 0 0 0-1-5L7 4',
 muscles:'M3 19c4-8 9-14 17-16-2 8-8 13-16 17M7 17l10-10M9 20l11-11',
 nerves:'M12 2v20M12 6l-7 5M12 10l7 5M12 15l-6 4',
 vascular:'M12 2v7m0 0-7 5v8m7-13 7 5v8M5 17l-3 3m17-3 3 3',
 organs:'M12 20S3 14 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12z',
 quiz:'M8 3h8v3l3 2v13H5V8l3-2zM9 12l2 2 4-4M9 17h6',
 flash:'M6 3h14v16H6zM3 7v15h13M10 8h6M10 12h6',
 guides:'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3zM12 6v14',
 search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6'
};
const ico=(name)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconPaths[name]+'"/></svg>';
const arrow=' <span aria-hidden="true">↗</span>';

export function prepareLanding(root, rawCanonical = process.env.SITE_CANONICAL || BASE, downloads = VERIFIED_DOWNLOADS) {
 const base=new URL(rawCanonical); if(!base.pathname.endsWith('/')) base.pathname+='/';
 const href=(p='')=>new URL(p,base).href;
 const app=href('app/');
 const assets=path.join(root,'assets');
 const font=fs.existsSync(assets)?fs.readdirSync(assets).find(n=>/^inter-latin-wght-normal-[A-Za-z0-9_-]+\.woff2$/.test(n)):undefined;
 const fontHead=font?'<link rel="preload" as="font" type="font/woff2" crossorigin href="'+href('assets/'+font)+'"><style>@font-face{font-family:Inter;src:url("'+href('assets/'+font)+'") format("woff2");font-weight:100 900;font-display:swap;}</style>':'';
 const entry=path.join(root,'index.html'), appEntry=path.join(root,'app','index.html');
 let application=fs.readFileSync(fs.existsSync(appEntry)?appEntry:entry,'utf8');
 if(!application.includes('data-vesalio-app')){
   // The app remains at the same origin; base keeps all data, models, modules, SW and PWA assets at the old root.
   application=application.replace(/\s*<!-- vesalio-seo:start -->[\s\S]*?<!-- vesalio-seo:end -->/g,'').replace(/<title>[^<]*<\/title>/,'').replace(/base-uri 'none'/g,"base-uri 'self'");
   application=application.replace(/(<meta[^>]+http-equiv="Content-Security-Policy"[^>]*>)/i,'$1\n<base href="../" data-vesalio-app>');
   if(!application.includes('data-vesalio-app')) application=application.replace('<head>','<head><base href="../" data-vesalio-app>');
   application=application.replace('</head>','<title>Anatavio — Interactive 3D anatomy atlas</title><meta name="robots" content="noindex, follow"><link rel="canonical" href="'+esc(href())+'"></head>');
   fs.mkdirSync(path.dirname(appEntry),{recursive:true});fs.writeFileSync(appEntry,application);
 }
 const mf=path.join(root,'manifest.webmanifest');
 if(fs.existsSync(mf)){const manifest=JSON.parse(fs.readFileSync(mf,'utf8'));manifest.start_url='./app/';fs.writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');}

 for(const lang of ['en','nl']){
  const nl=lang==='nl', t=content[lang], url=href(nl?'nl/':'');
  const index=href(nl?'nl/anatomie/structuren/':'anatomy/structures/');
  const guide=href(nl?'nl/anatomie/':'learn/');
  const title=nl?'Gratis 3D-anatomie – Interactieve atlas van het menselijk lichaam | Anatavio':'3D Anatomy – Free Interactive Human Anatomy Atlas | Anatavio';
  const desc=t.lead;
  const guidePaths=nl?['skelet/','spieren/','zenuwstelsel/','bloedvaten/','organen/']:['skeletal-system/','muscular-system/','nervous-system/','blood-vessels/','organs/'];
  const systems=t.systems.map((s,i)=>{const target=href((nl?'nl/anatomie/':'learn/')+guidePaths[i]);const final=fs.existsSync(path.join(root,new URL(target).pathname.slice(base.pathname.length),'index.html'))?target:app+'?system=organs';return '<a class="system-card" href="'+final+'"><span class="system-icon system-'+i+'">'+ico(['skeleton','muscles','nerves','vascular','organs'][i])+'</span><strong>'+esc(s[1])+'</strong><span>'+esc(s[2])+'</span><span class="card-arrow" aria-hidden="true">↗</span></a>';}).join('');
  const studies=t.study.map(([id,name,description])=>'<a class="study-card" href="'+(id==='guides'?index:app+'?start='+id)+'"><span class="study-icon">'+ico(id)+'</span><h3>'+esc(name)+'</h3><p>'+esc(description)+'</p><span class="card-arrow" aria-hidden="true">↗</span></a>').join('');
  const schema={'@context':'https://schema.org','@type':'WebApplication',name:'Anatavio',url:href(),description:content.en.lead,applicationCategory:'EducationalApplication',operatingSystem:'Web browser',offers:{'@type':'Offer',price:0,priceCurrency:'EUR'},inLanguage:['en','nl']};
  const page='<!doctype html><html lang="'+lang+'" data-vesalio-landing data-app="'+esc(app)+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(url)+'"><link rel="alternate" hreflang="en" href="'+href()+'"><link rel="alternate" hreflang="nl" href="'+href('nl/')+'"><link rel="alternate" hreflang="x-default" href="'+href()+'"><meta name="robots" content="index, follow, max-image-preview:large"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+url+'"><meta property="og:image" content="'+href('landing-art/skeleton.webp')+'"><meta name="theme-color" content="#fafafb"><script src="'+href('landing-theme.js')+'"></script>'+fontHead+'<link rel="icon" href="'+href('favicon.svg')+'"><link rel="stylesheet" href="'+href('landing.css')+'"><link rel="manifest" href="'+href('manifest.webmanifest')+'"><script type="application/ld+json">'+json(schema)+'</script><script src="'+href('landing.js')+'" defer></script></head><body>'+
  '<a class="skip" href="#main">'+(nl?'Naar inhoud':'Skip to content')+'</a><header class="site-header"><nav class="wrap site-nav" aria-label="'+(nl?'Hoofdnavigatie':'Main navigation')+'"><a class="brand" href="'+url+'"><img src="'+href('favicon.svg')+'" width="35" height="35" alt=""><span>Anatavio</span></a><div class="nav-links">'+[...t.nav,nl?'Downloads':'Downloads'].map((label,i)=>'<a href="#'+['explore','study','how','downloads'][i]+'">'+esc(label)+'</a>').join('')+'</div><div class="nav-actions"><button type="button" class="theme-toggle" data-theme-toggle aria-label="'+(nl?'Thema wijzigen':'Change theme')+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path class="moon" d="M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2z"/><path class="sun" d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg></button><a class="language" lang="'+(nl?'en':'nl')+'" href="'+href(nl?'':'nl/')+'">'+t.lang+'</a><a class="button small primary" href="'+app+'">'+esc(t.open)+arrow+'</a></div></nav></header>'+
  '<main id="main"><section class="wrap hero"><div class="hero-copy"><p class="eyebrow">'+esc(t.eyebrow)+'</p><h1>'+esc(t.h1)+'</h1><p class="lead">'+esc(t.lead)+'</p><div class="hero-actions"><a class="button primary" href="'+app+'">'+esc(t.cta)+arrow+'</a><a class="button secondary" href="#downloads"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg>'+(nl?'Download Anatavio':'Download Anatavio')+'</a></div><ul class="benefits">'+t.tags.map(s=>'<li><span aria-hidden="true">✓</span>'+esc(s)+'</li>').join('')+'</ul></div>'+
  '<div class="preview"><div class="preview-top"><div class="preview-heading"><img src="'+href('favicon.svg')+'" width="25" height="25" alt=""><strong>'+esc(t.preview)+'</strong></div><a class="preview-atlas-link" href="'+app+'">'+(nl?'Open atlas':'Open atlas')+' ↗</a></div><div class="preview-stage"><div class="preview-grid" aria-hidden="true"></div><div class="preview-controls" role="group" aria-label="'+(nl?'Afbeelding vergroten':'Preview zoom')+'"><button type="button" data-zoom="in" aria-label="'+(nl?'Vergroten':'Zoom in')+'">+</button><button type="button" data-zoom="out" aria-label="'+(nl?'Verkleinen':'Zoom out')+'">−</button><button type="button" data-zoom="reset" aria-label="'+(nl?'Voorbeeld herstellen':'Reset preview')+'">↺</button></div><img id="preview-image" src="'+href('landing-art/skeleton.webp')+'" alt="'+esc(t.layers[0][1])+'" width="480" height="650" fetchpriority="high"><div class="preview-caption"><strong id="preview-name">'+esc(t.layers[0][1])+'</strong><p id="preview-description">'+esc(t.layers[0][2])+'</p><a id="preview-open" href="'+app+'?system=skeleton">'+esc(t.openLayer)+arrow+'</a></div></div><div class="layer-picker" role="group" aria-label="'+esc(t.preview)+'">'+t.layers.map(([id,name,text],i)=>'<button type="button" aria-pressed="'+(i===0)+'" data-system="'+id+'" data-image="'+href('landing-art/'+id+'.webp')+'" data-name="'+esc(name)+'" data-description="'+esc(text)+'"><i class="'+id+'"></i>'+esc(name)+'</button>').join('')+'</div><p class="preview-foot">'+esc(t.previewNote)+' · <a href="https://www.z-anatomy.com/">Z-Anatomy</a> / <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p></div></section>'+
  '<section class="wrap search-strip"><div><h2>'+esc(t.searchTitle)+'</h2></div><form action="'+app+'" method="get" role="search"><label class="sr-only" for="anatomy-search">'+esc(t.searchLabel)+'</label>'+ico('search')+'<input id="anatomy-search" type="search" name="q" placeholder="'+esc(t.searchPlaceholder)+'" required><button class="button primary" type="submit">'+esc(t.search)+'</button></form></section>'+
  '<section class="wrap section" id="explore"><div class="section-head"><div><h2>'+esc(t.exploreTitle)+'</h2><p>'+esc(t.exploreLead)+'</p></div><a class="text-link" href="'+index+'">'+esc(t.browse)+arrow+'</a></div><div class="system-grid">'+systems+'</div><div class="regions">'+t.regions.map((r,i)=>'<a href="'+href((nl?'nl/anatomie/regios/':'anatomy/regions/')+regionIds[i]+'/')+'">'+esc(r)+arrow+'</a>').join('')+'</div></section>'+
  '<section class="study-section" id="study"><div class="wrap section study-layout"><div><h2>'+esc(t.studyTitle)+'</h2><p class="section-lead">'+esc(t.studyLead)+'</p><div class="study-grid">'+studies+'</div></div><div class="quiz-demo"><div class="demo-label">'+esc(t.demoTitle)+'</div><h3>'+esc(t.question)+'</h3><div class="demo-options" role="group" aria-label="'+esc(t.question)+'">'+t.options.map((o,i)=>'<button type="button" data-answer="'+(i===1?'correct':'incorrect')+'">'+esc(o)+'</button>').join('')+'</div><p id="demo-feedback" aria-live="polite" data-correct="'+esc(t.correct)+'" data-incorrect="'+esc(t.incorrect)+'"></p><a href="'+app+'?start=quiz" class="text-link">'+esc(t.tryQuiz)+arrow+'</a></div></div></section>'+
  '<section class="wrap section" id="how"><h2>'+esc(t.howTitle)+'</h2><div class="steps">'+t.steps.map(([name,detail],i)=>'<article><span class="step-number" aria-hidden="true">'+(i+1)+'</span><h3>'+esc(name)+'</h3><p>'+esc(detail)+'</p></article>').join('')+'</div><div class="workspace"><h3>'+esc(t.toolsTitle)+'</h3><ul>'+t.tools.map(x=>'<li><span aria-hidden="true">✓</span>'+esc(x)+'</li>').join('')+'</ul><a href="'+app+'" class="button primary">'+esc(t.open)+arrow+'</a></div></section>'+
  renderDownloads(lang,app,downloads)+
  '<section class="wrap section faq"><h2>'+esc(t.faqTitle)+'</h2><div>'+t.faqs.map(([q,a])=>'<details><summary>'+esc(q)+'</summary><p>'+esc(a)+'</p></details>').join('')+'</div></section>'+
  '<section class="final"><div class="wrap final-inner"><div><h2>'+esc(t.finalTitle)+'</h2><p>'+esc(t.finalLead)+'</p></div><a class="button primary" href="'+app+'">'+esc(t.cta)+arrow+'</a></div></section></main>'+
  '<footer class="wrap site-footer"><a class="brand" href="'+url+'"><img src="'+href('favicon.svg')+'" width="30" height="30" alt=""> Anatavio</a><p>'+esc(t.credits)+' '+esc(t.footer)+'</p><div><a href="'+guide+'">'+esc(t.second)+'</a><a href="#downloads">Downloads</a><a href="'+app+'">'+esc(t.open)+'</a><a href="https://github.com/PwndAtomic/Vesalio">GitHub ↗</a><a href="'+href(nl?'':'nl/')+'">'+esc(t.lang)+'</a></div></footer></body></html>';
  const file=path.join(root,nl?'nl/index.html':'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,page);
 }
}
