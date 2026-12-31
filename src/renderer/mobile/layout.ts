// One viewport calculation for the mobile shell, camera and keyboard.
export const sideWorkspace = () => innerWidth >= 650 || (innerWidth >= 560 && innerHeight <= 500 && innerWidth>innerHeight);
export const keyboardInset = () => Math.max(0, innerHeight - ((visualViewport?.height ?? innerHeight) + (visualViewport?.offsetTop ?? 0)));
export function mobileInsets(): {top:number;bottom:number} {
  const canvas = document.querySelector<HTMLElement>('.viewer-canvas');
  if (!canvas || document.documentElement.classList.contains('m2-focus')) return {top:0,bottom:0};
  const r = canvas.getBoundingClientRect();
  if (!r.height || !r.width) return {top:0,bottom:0};
  const visible = (selector:string) => [...document.querySelectorAll<HTMLElement>(selector)].map(el=>el.getBoundingClientRect()).filter(b=>b.height>0 && Math.max(0,Math.min(b.right,r.right)-Math.max(b.left,r.left))>=r.width*.55);
  const top = Math.max(0,...visible('.m2-top').map(b=>b.bottom-r.top));
  const bottom = Math.max(0,keyboardInset(),...visible('.m2-tabs,.m2-sheet,.m2-peek,.vs-mw,.vs-mw-moving,.crs-sheet,.tl-sheet').map(b=>r.bottom-b.top));
  const safeTop = Math.min(r.height*.35,top);
  return {top:safeTop,bottom:Math.min(r.height*.8-safeTop,bottom)};
}
