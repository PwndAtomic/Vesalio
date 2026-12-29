// Desktop: the dragged width of the left panel (.sidebar) is passed to desktopFix.css as --vs-sidebar-w. The drag gives the panel an inline width (or the saved width in localStorage osteo.ui.panels, key sidebarW);
// before, an !important rule of 260 px hid it (the layout test: "panel drag changes the width", "width is saved", "kept after reload"). Not on the phone layout.
import './desktopFix.css';

const root = document.documentElement;

function savedWidth(): string | null {
  try { const v = Number((JSON.parse(localStorage.getItem('osteo.ui.panels') || '{}') as { sidebarW?: number }).sidebarW); return v >= 200 && v <= 900 ? v + 'px' : null; } catch { return null; }
}

function sync(): void {
  if (document.querySelector('.app.phone')) return;
  const sb = document.querySelector('.sidebar') as HTMLElement | null;
  if (!sb) return;
  const inline = sb.style.width;
  if (inline && /px$/.test(inline)) { if (root.style.getPropertyValue('--vs-sidebar-w') !== inline) root.style.setProperty('--vs-sidebar-w', inline); return; }
  const saved = savedWidth();
  if (saved && !root.style.getPropertyValue('--vs-sidebar-w')) root.style.setProperty('--vs-sidebar-w', saved);
}

sync();
window.setInterval(sync, 100);
