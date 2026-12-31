// Download metadata comes from the official public release repository at publish time.
// A known published release is retained if GitHub's API is unavailable.
const REPO='https://github.com/PwndAtomic/Vesalio';
const API='https://api.github.com/repos/PwndAtomic/Vesalio/releases?per_page=20';
const KINDS=['setup','portable','apk','ipa'];
const tag='v1.8.6';
const fallback=(name,size)=>({name,size,tag,url:REPO+'/releases/download/'+tag+'/'+name,release:REPO+'/releases/tag/'+tag});
export const VERIFIED_DOWNLOADS={
 setup:fallback('Vesalio-Setup-1.8.6.exe',131830035),
 portable:fallback('Vesalio-Portable-1.8.6.exe',131491385),
 apk:fallback('Vesalio-1.8.6.apk',146101038),
 ipa:fallback('Vesalio-1.8.6.ipa',138628819)
};
function kind(name){
 if(/\.exe$/i.test(name)&&/portable/i.test(name))return 'portable';
 if(/\.exe$/i.test(name)&&/setup|installer/i.test(name))return 'setup';
 if(/\.apk$/i.test(name))return 'apk';
 if(/\.ipa$/i.test(name))return 'ipa';
 return null;
}
function officialUrl(value, path){
 try {const u=new URL(value);return u.protocol==='https:'&&u.hostname==='github.com'&&u.pathname.startsWith('/PwndAtomic/Vesalio/releases/'+path+'/')&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export async function getLatestDownloads(){
 try{
  const response=await fetch(API,{headers:{Accept:'application/vnd.github+json','User-Agent':'Anatavio-site-build'},signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('GitHub API '+response.status);
  const releases=await response.json();
  if(!Array.isArray(releases))throw Error('Invalid release metadata');
  const found={};
  for(const r of releases){
   if(r.draft||r.prerelease||!Array.isArray(r.assets)||typeof r.tag_name!=='string')continue;
   const release=officialUrl(r.html_url,'tag');if(!release)continue;
   for(const a of r.assets){
    if(typeof a.name!=='string')continue;
    const k=kind(a.name),url=officialUrl(a.browser_download_url,'download');
    if(!k||found[k]||!url||!Number.isFinite(a.size)||a.size<=0)continue;
    found[k]={name:a.name,size:a.size,tag:r.tag_name,url,release};
   }
  }
  console.log('Official Anatavio download assets refreshed: '+Object.keys(found).join(', '));
  return {...VERIFIED_DOWNLOADS,...found};
 }catch(e){console.log('Download metadata: using verified release fallback ('+String(e)+')');return VERIFIED_DOWNLOADS;}
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(d)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const icons={
 windows:svg('M3 4l8-1v9H3zm10-1l8-1v10h-8zM3 14h8v9l-8-1zm10 0h8v10l-8-1z'),
 android:svg('M5 10a7 7 0 0 1 14 0v7H5zM7 4 5 2m12 2 2-2M9 8h.01M15 8h.01M8 17v4m8-4v4'),
 apple:svg('M16 3H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM10 6h4M11 18h2'),
 web:svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c5 5 5 15 0 20-5-5-5-15 0-20z'),
 down:svg('M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4')
};
const formatSize=(n,lang)=>new Intl.NumberFormat(lang,{maximumFractionDigits:0}).format(n/1048576)+' MiB';
export function renderDownloads(lang,app,downloads=VERIFIED_DOWNLOADS){
 const nl=lang==='nl',T=(a,b)=>nl?a:b;
 const asset=(key,label,style='secondary')=>{
  const d=downloads[key];if(!d)return '';
  return '<a data-asset="'+key+'" class="download-asset '+style+'" href="'+esc(d.url)+'"><span>'+icons.down+'<strong>'+esc(label)+'</strong><small>'+esc(d.tag)+' · '+esc(formatSize(d.size,lang))+'</small></span><span aria-hidden="true">↓</span></a><a class="release-note" href="'+esc(d.release)+'">'+T('Release-informatie','Release details')+'</a>';
 };
 const card=(platform,name,caption,body,note)=>'<article class="download-card" data-platform="'+platform+'"><div class="download-card-head"><span class="download-icon">'+icons[platform]+'</span><div><h3>'+esc(name)+'</h3><p>'+esc(caption)+'</p></div></div><p class="device-recommendation" hidden>'+T('Aanbevolen voor jouw toestel','Recommended for your device')+'</p><div class="download-card-actions">'+body+'</div><p class="download-note">'+esc(note)+'</p></article>';
 return '<section class="wrap section downloads" id="downloads"><div class="section-head"><div><h2>'+T('Download Anatavio','Get Anatavio')+'</h2><p>'+T('Kies je platform. De webatlas is altijd toegankelijk zonder installatie.','Choose your platform. The web atlas is always available without an installation.')+'</p></div><a class="text-link" href="'+REPO+'/releases">'+T('Alle versies op GitHub','All releases on GitHub')+' ↗</a></div><div class="download-grid">'+
 card('windows','Windows',T('Desktop · x64','Desktop · x64'),asset('setup',T('Installatiebestand (.exe)','Installer (.exe)'),'primary')+asset('portable',T('Portable versie (.exe)','Portable version (.exe)')),T('De portable versie vereist geen installatie. Beide zijn officiële GitHub-releasebestanden.','The portable version needs no installation. Both are official GitHub release assets.'))+
 card('android','Android',T('Telefoon en tablet','Phone and tablet'),asset('apk',T('Download APK','Download APK'),'primary'),T('Handmatige installatie buiten Google Play; de APK is debug-ondertekend. Sta installatie van deze vertrouwde bron alleen toe als je dit wilt.','Manual installation outside Google Play; the APK is debug-signed. Allow installation from this trusted source only if you choose to.'))+
 card('apple','iPhone & iPad',T('Webapp aanbevolen','Web app recommended'),'<a class="button primary" href="'+app+'">'+T('Open de webapp','Open web app')+' ↗</a>'+asset('ipa',T('Download IPA (unsigned)','Download IPA (unsigned)')),T('Het IPA-bestand is niet ondertekend en kan niet rechtstreeks worden geïnstalleerd; zelf ondertekenen is noodzakelijk. Safari kan de webapp op het beginscherm plaatsen.','The IPA is unsigned and cannot be installed directly; it requires self-signing. Safari can add the web app to your Home Screen.'))+
 card('web',T('Webapp','Web app'),'macOS · Linux · ChromeOS · '+T('alle apparaten','all devices'),'<a class="button primary" href="'+app+'">'+T('Start in browser','Open in browser')+' ↗</a><button type="button" class="button secondary install-pwa" hidden>'+T('Installeer webapp','Install web app')+'</button><a class="release-note" href="'+REPO+'">'+T('Open broncode','Open source code')+' ↗</a>',T('Geen native installatie nodig. Voeg Anatavio toe aan je beginscherm of installeer via het browsermenu als dit wordt ondersteund.','No native installation needed. Add Anatavio to your Home Screen or install via the browser menu where supported.'))+
 '</div><details class="install-help"><summary>'+T('Hoe installeer ik de webapp?','How do I install the web app?')+'</summary><div class="install-grid"><div><strong>iOS / iPadOS</strong><p>'+T('Open de atlas in Safari, kies Deel en vervolgens Zet op beginscherm.','Open the atlas in Safari, tap Share, then Add to Home Screen.')+'</p></div><div><strong>Android</strong><p>'+T('Open de atlas in Chrome en kies Installeren of Toevoegen aan startscherm in het menu.','Open the atlas in Chrome and choose Install or Add to Home screen from the menu.')+'</p></div><div><strong>PC / Mac / Linux</strong><p>'+T('Open de atlas in een geschikte browser. Kies indien beschikbaar Installeren via de adresbalk of het browsermenu.','Open the atlas in a compatible browser. If available, use Install in the address bar or browser menu.')+'</p></div></div></details><p class="download-foot">'+T('De browsereditie kan nieuwer zijn dan de gedownloade apps. De versies hierboven horen bij de daadwerkelijk gepubliceerde bestanden.','The browser edition may be newer than the downloadable apps. The versions above refer to the actual published files.')+'</p></section>';
}
