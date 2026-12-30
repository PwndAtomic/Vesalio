// Read the same theme and accent settings as the atlas, without changing its preferences.
(() => {
  const root=document.documentElement;
  const system=matchMedia('(prefers-color-scheme: dark)');
  const accents=['coral','teal','blue','violet','rose','amber','green'];
  let override=null,settings={};
  function read(){
    try { settings=JSON.parse(localStorage.getItem('osteo.settings')||'{}')||{};override=localStorage.getItem('vesalio.landing.theme'); } catch {settings={};}
  }
  function apply(){
    const pref=override||settings.theme||'system';
    const theme=pref==='dark'||(pref!=='light'&&system.matches)?'dark':'light';
    root.dataset.theme=theme;
    root.dataset.accent=accents.includes(settings.accent)?settings.accent:'teal';
    root.classList.toggle('oled',theme==='dark'&&settings.oled!==false);
    try{root.classList.toggle('warm',theme==='light'&&localStorage.getItem('osteo.ui.warm')==='1');}catch{}
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',theme==='dark'?(settings.oled===false?'#22252a':'#151517'):'#fafafb');
    const btn=document.querySelector('[data-theme-toggle]');
    if(btn){const nl=root.lang==='nl';const label=theme==='dark'?(nl?'Licht thema':'Light theme'):(nl?'Donker thema':'Dark theme');btn.setAttribute('aria-label',label);btn.title=label;btn.dataset.mode=theme;}
  }
  read();apply();
  system.addEventListener?.('change',apply);
  window.addEventListener('storage',()=>{read();apply();});
  document.addEventListener('DOMContentLoaded',()=>{
    apply();
    document.querySelector('[data-theme-toggle]')?.addEventListener('click',()=>{
      override=root.dataset.theme==='dark'?'light':'dark';
      try{localStorage.setItem('vesalio.landing.theme',override);}catch{}
      apply();
    });
  });
})();
