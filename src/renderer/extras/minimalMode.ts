// Minimal workspace: one switch hides the side panels, the tools and the title bar buttons, so only the 3D view, the search and the floating toolbar stay.
// Switch: the last button of the floating toolbar, or Ctrl+Shift+M. The choice is remembered on this device (localStorage). The styles are in refine.css (class ws-min on the html element).
const KEY = 'vesalio.ui.minimal';
const CLS = 'ws-min';

const read = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const write = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage not available: kept for this session only */ } };

export const isMinimal = (): boolean => document.documentElement.classList.contains(CLS);

export function setMinimal(on: boolean): void {
  document.documentElement.classList.toggle(CLS, on);
  write(on);
  window.dispatchEvent(new CustomEvent('vesalio:minimal', { detail: on }));
  window.dispatchEvent(new Event('resize')); // the 3D view takes the room of the hidden panels
}

export function startMinimalMode(): void {
  if (read()) document.documentElement.classList.add(CLS);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); setMinimal(!isMinimal()); }
  });
}
