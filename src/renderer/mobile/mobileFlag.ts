// The new phone layer (src/renderer/mobile/) is behind a switch: open the site with ?m2=1 to turn it on, ?m2=0 to turn it off. The choice is kept on this device.
const KEY = 'osteo.m2';

export function mobileOn(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('m2');
    if (q === '1') localStorage.setItem(KEY, '1');
    else if (q === '0') localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === '1';
  } catch { return false; }
}

/** Turns the new layer on or off and reloads the page. */
export function setMobile(on: boolean): void {
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* storage not available */ }
  window.location.reload();
}
