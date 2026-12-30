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
  const feedback=document.getElementById('demo-feedback');
  for(const button of document.querySelectorAll('[data-answer]')) button.addEventListener('click',()=>{
    for(const b of document.querySelectorAll('[data-answer]'))b.removeAttribute('data-result');
    const correct=button.dataset.answer==='correct';button.dataset.result=correct?'correct':'incorrect';
    feedback.textContent=correct?feedback.dataset.correct:feedback.dataset.incorrect;
  });
})();
