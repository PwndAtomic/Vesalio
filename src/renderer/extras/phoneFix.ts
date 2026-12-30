// Phone: two more clean-ups next to extras/phoneUx.ts (a separate file, so that file stays as it is).
// - The tour of the 3D model (extras/tour3d.ts, .tr3-root / .tr3-dim) stops when a panel opens: it sends the same Escape the tour itself listens for. Before, it lay over the Study panel.
// - In the steps of that tour the lines that only talk about a click ("Klik op het model") are removed; on a touch screen the line about a tap stays.
// The phone camera (zoom, pinch, double tap, reset) lives in extras/phoneCamera.ts, the framing of body parts in Study in extras/phoneStudy.ts, the one-window-at-a-time rules in extras/phoneWindows.ts, focus mode, idle fade and the collapsed card in extras/phoneFocus.ts,
// emoji and Structure of the day in extras/phoneTidy.ts, centring, the views menu, Settings categories and the keyboard in extras/phoneExtras.ts, the visual body selector, the card actions, the cube as direction buttons and the pick of the day in Study in extras/phoneBody.ts, all loaded from here.
// phoneDebug.ts: ?novs=1 switches the phone camera hooks off, __vsDebug() in the console dumps the camera state; __vsErrors lists script errors.
// settingsFit.css keeps Settings inside the width of a narrow screen; desktopFix.ts lets the dragged width of the desktop sidebar show.
// setLink.ts: opens a study set from a link (#sz=...) after asking.
// engineHooks.ts (all devices): predictable camera, recovery after a lost WebGL context, automatic quality and the filter chip; ?nohooks=1 switches them off.
import './phoneDebug';
import './phoneCamera';
import './phoneStudy';
import './phoneWindows';
import './phoneFocus';
import './phoneTidy';
import './phoneExtras';
import './phoneBody';
import './phoneDay.css';
import './desktopFix';
import './settingsFit.css';
import './engineHooks';
import './setLink';

const isPhone = (): boolean => !!document.querySelector('.app.phone');

function tick(): void {
  if (!isPhone()) return;
  if (document.querySelector('.tr3-root, .tr3-dim') && document.querySelector('.sheet:not(.quiz)')) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }
  document.querySelectorAll<HTMLElement>('.tr3-opts li').forEach((li) => {
    const t = li.textContent ?? '';
    if (/klik|click/i.test(t) && !/tik|tap/i.test(t)) li.remove();
  });
}

let raf = 0;
new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(() => { raf = 0; tick(); }); }).observe(document.body, { childList: true, subtree: true });
