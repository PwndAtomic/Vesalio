// Keep links shared before the landing-page split working, including compressed study sets.
(() => {
  const app = document.documentElement.dataset.app;
  if (!app) return;
  const q = new URLSearchParams(location.search);
  if (['structure','q','start','system','m2'].some(k=>q.has(k)) || /(?:^#|&)(?:v|z|sv|sz)=/.test(location.hash)) {
    const target = new URL(app);
    target.search = location.search;
    target.hash = location.hash;
    location.replace(target.href);
    return;
  }
  const image=document.getElementById('preview-image');
  const name=document.getElementById('preview-name');
  const description=document.getElementById('preview-description');
  const open=document.getElementById('preview-open');
  const buttons=[...document.querySelectorAll('[data-system]')];
  for(const button of buttons) button.addEventListener('click',()=>{
    for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));
    image.src=button.dataset.image;image.alt=button.dataset.name;
    name.textContent=button.dataset.name;description.textContent=button.dataset.description;
    const target=new URL(app);target.searchParams.set('system',button.dataset.system);open.href=target.href;
  });
  // This is a lightweight picture preview, not a second 3D renderer.
  let zoom=1;
  const zoomButtons=[...document.querySelectorAll('[data-zoom]')];
  function updateZoom(){
    image?.style.setProperty('--preview-zoom',String(zoom));
    for(const b of zoomButtons) b.disabled=(b.dataset.zoom==='in'&&zoom>=1.8)||(b.dataset.zoom==='out'&&zoom<=.8)||(b.dataset.zoom==='reset'&&zoom===1);
  }
  for(const b of zoomButtons)b.addEventListener('click',()=>{zoom=b.dataset.zoom==='reset'?1:Math.round(Math.max(.8,Math.min(1.8,zoom+(b.dataset.zoom==='in' ? 0.2 : -0.2)))*10)/10;updateZoom();});
  updateZoom();

  // Local device detection only, to highlight the relevant official download.
  const ua=navigator.userAgent||'';
  const platform=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'apple':/Android/i.test(ua)?'android':/Windows/i.test(ua)?'windows':'web';
  const card=document.querySelector('[data-platform="'+platform+'"]');
  if(card){card.classList.add('recommended');const note=card.querySelector('.device-recommendation');if(note)note.hidden=false;}
  let installEvent=null;
  const install=document.querySelector('.install-pwa');
  window.addEventListener('beforeinstallprompt',event=>{
    event.preventDefault();installEvent=event;
    if(install)install.hidden=false;
  });
  install?.addEventListener('click',async()=>{
    if(!installEvent)return;
    const event=installEvent;installEvent=null;install.hidden=true;
    try{await event.prompt();await event.userChoice;}catch{/* browser does not support a prompt now */}
  });
  window.addEventListener('appinstalled',()=>{installEvent=null;if(install)install.hidden=true;});

  const feedback=document.getElementById('demo-feedback');
  for(const button of document.querySelectorAll('[data-answer]')) button.addEventListener('click',()=>{
    for(const b of document.querySelectorAll('[data-answer]'))b.removeAttribute('data-result');
    const correct=button.dataset.answer==='correct';button.dataset.result=correct?'correct':'incorrect';
    feedback.textContent=correct?feedback.dataset.correct:feedback.dataset.incorrect;
  });
})();
