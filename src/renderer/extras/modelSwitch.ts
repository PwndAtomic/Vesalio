// Model switch in Settings: Z-Anatomy or BodyParts3D, on every platform (PC browser, Windows app, phone).
// The old switch sat inside the Learn menu and only showed when the BodyParts3D data was found; this row is always there.
// The choice is saved as osteo.modelSet (read by the data loader) and the page reloads, like the switch in the Learn menu does.
const KEY = 'osteo.modelSet';
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);

let available: boolean | null = null;
function check(): Promise<boolean> {
  if (available !== null) return Promise.resolve(available);
  return fetch('data-bp/layers.json', { method: 'HEAD' }).then((r) => r.ok).catch(() => false).then((v) => { available = v; return v; });
}

const current = (): 'z-anatomy' | 'bodyparts3d' => { try { return localStorage.getItem(KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy'; } catch { return 'z-anatomy'; } };
const choose = (v: 'z-anatomy' | 'bodyparts3d'): void => {
  if (v === current()) return;
  try { localStorage.setItem(KEY, v); } catch { /* storage not available */ }
  window.location.reload();
};

function build(): HTMLElement {
  const row = document.createElement('div');
  row.className = 'form-row ex-model-row';
  const label = document.createElement('span');
  label.textContent = T('Anatomiemodel', 'Anatomy model');
  const seg = document.createElement('div');
  seg.className = 'segmented';
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', label.textContent);
  const mk = (id: 'z-anatomy' | 'bodyparts3d', text: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = text; b.dataset.model = id;
    const on = current() === id;
    b.setAttribute('aria-checked', String(on)); b.className = on ? 'selected' : '';
    b.addEventListener('click', () => choose(id));
    return b;
  };
  seg.append(mk('z-anatomy', 'Z-Anatomy'), mk('bodyparts3d', 'BodyParts3D'));
  const note = document.createElement('small');
  note.className = 'muted small ex-model-note';
  note.style.display = 'none';
  row.append(label, seg, note);
  void check().then((ok) => {
    if (ok) return;
    const bp = seg.querySelector<HTMLButtonElement>('[data-model="bodyparts3d"]');
    if (bp && current() !== 'bodyparts3d') { bp.disabled = true; bp.title = T('Niet beschikbaar in deze versie', 'Not available in this version'); }
    note.textContent = T('BodyParts3D zit niet in deze versie van de app.', 'BodyParts3D is not part of this version of the app.');
    note.style.display = 'block';
  });
  return row;
}

function inject(): void {
  const title = document.getElementById('settings-title');
  const modal = title?.closest('.modal');
  if (!modal || modal.querySelector('.ex-model-row')) return;
  const heads = [...modal.querySelectorAll('h4')];
  const anchor = heads[1] ?? modal.querySelector('.modal-foot');
  const row = build();
  if (anchor) anchor.parentElement?.insertBefore(row, anchor); else modal.appendChild(row);
}

export function startModelSwitch(): void {
  let timer = 0;
  new MutationObserver(() => { if (!timer) timer = window.setTimeout(() => { timer = 0; inject(); }, 80); }).observe(document.body, { childList: true, subtree: true });
}
