// Desktop: the dragged width of the left panel (.sidebar) is passed to desktopFix.css as --vs-sidebar-w. The drag gives the panel an inline width (or the saved width in localStorage osteo.ui.panels, key sidebarW);
// before, an !important rule of 260 px hid it (the layout test: "panel drag changes the width", "width is saved", "kept after reload"). Not on the phone layout.
import './desktopFix.css';

// panelResize owns the width and persistence. Initialise the CSS variable before React mounts.
try {
  const saved = JSON.parse(localStorage.getItem('osteo.ui.panels') || '{}')?.sidebarW;
  if (Number.isFinite(saved)) document.documentElement.style.setProperty('--vs-sidebar-w',Math.max(240,Math.min(360,saved))+'px');
} catch { /* use the stylesheet default */ }
