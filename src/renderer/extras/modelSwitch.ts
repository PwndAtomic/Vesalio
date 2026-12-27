// Model switch in Settings: Z-Anatomy or BodyParts3D, on every platform (PC browser, Windows app, phone).
// The old switch sat inside the Learn menu and only showed when the BodyParts3D data was found; this row is always there.
// The choice is saved as osteo.modelSet (read by the data loader) and the page reloads, like the switch in the Learn menu does.
const KEY = 'osteo.modelSet';
const isNl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');
const T = (a: string, b: string): string => (isNl() ? a : b);

let available: Promise<boolean> | null = null;
export function bodyPartsAvailable(): Promise<boolean> {
  if (!available) {
    const pending = Promise.all([fetch('data-bp/layers.json'), fetch('models/manifest.json')]).then(async ([data, manifest]) => {
      if (!data.ok || !manifest.ok) return false;
      const d = await data.json() as { layers?: { id: string; modelFolder: string; modelFile: string }[] };
      const m = await manifest.json() as { files?: string[] };
      const skeleton = Array.isArray(d.layers) ? d.layers.find((l) => l.id === 'skeleton') : undefined;
      return !!skeleton && Array.isArray(m.files) && m.files.includes('models/' + skeleton.modelFolder + '/' + skeleton.modelFile);
    }).catch(() => false);
    available = pending;
    void pending.then((ok) => { if (!ok && available === pending) available = null; });
  }
  return available;
}

const current = (): 'z-anatomy' | 'bodyparts3d' => { try { return localStorage.getItem(KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy'; } catch { return 'z-anatomy'; } };
const choose = async (v: 'z-anatomy' | 'bodyparts3d'): Promise<void> => {
  if (v === current() || (v === 'bodyparts3d' && !await bodyPartsAvailable())) return;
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
    b.disabled = id === 'bodyparts3d' && !on;
    b.addEventListener('click', () => { void choose(id); });
    return b;
  };
  seg.append(mk('z-anatomy', 'Z-Anatomy'), mk('bodyparts3d', 'BodyParts3D'));
  const note = document.createElement('small');
  note.className = 'muted small ex-model-note';
  note.style.display = 'none';
  row.append(label, seg, note);
  void bodyPartsAvailable().then((ok) => {
    const bp = seg.querySelector<HTMLButtonElement>('[data-model="bodyparts3d"]');
    if (ok) { if (bp) bp.disabled = false; return; }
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
