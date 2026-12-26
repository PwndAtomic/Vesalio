// Usage counters for the anonymous statistics (only started when the statistics are on, see profile.ts). Nothing here records what a person types or does in detail:
// it counts that a screen was opened, that a quiz or flashcard session started and ended, which layers were switched on, which structure was selected (its Latin name),
// search words that found nothing (letters only, at most 24), errors, a frame rate class and the loading speed class of a layer. The numbers go out with the next beat.
// It reaches the viewer through window.__vesalioEngine and the page through observers; it changes nothing in the app.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { track, trackStructure, trackEmptySearch } from '../profile';

const eng = (): any => (window as any).__vesalioEngine ?? null;
const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28);

let started = false;
const once = new Set<string>();
const first = (name: string): boolean => { if (once.has(name)) return false; once.add(name); return true; };
let errCount = 0;

// ---- engine: layers, loading speed, quiz and flashcard sessions, frame rate
function hookEngine(): void {
  let tries = 0;
  const t0 = performance.now();
  const timer = window.setInterval(() => {
    const e = eng();
    if (++tries > 240) { window.clearInterval(timer); return; }
    if (!e?.setLayerVisible || !e.ensureLayer) return;
    window.clearInterval(timer);

    const setVis = e.setLayerVisible.bind(e);
    e.setLayerVisible = (id: string, on: boolean, ...rest: unknown[]) => {
      // only what a person switches on after the start (the saved session is restored in the first seconds)
      if (on && performance.now() - t0 > 9000 && /^[a-z]{3,16}$/.test(String(id)) && first('lay_' + id)) track('lay_' + id);
      return setVis(id, on, ...rest);
    };

    const ensure = e.ensureLayer.bind(e);
    e.ensureLayer = (id: string, ...rest: unknown[]) => {
      const start = performance.now();
      const res = ensure(id, ...rest);
      if (res && typeof res.then === 'function' && /^[a-z]{3,16}$/.test(String(id)) && !once.has('ld_' + id)) {
        void res.then(() => {
          const ms = performance.now() - start;
          if (ms < 40) return; // already there
          once.add('ld_' + id);
          track('ld_' + id + '_' + (ms < 2000 ? 'fast' : ms < 8000 ? 'ok' : 'slow'));
        }).catch(() => { if (errCount++ < 5) track('err_model'); });
      }
      return res;
    };

    // quiz and flashcards: the app calls setQuizMode(true) for both; the left panel tells which one it is
    const setQuiz = e.setQuizMode?.bind(e);
    if (setQuiz) {
      let session: { kind: 'quiz' | 'flash'; done: boolean; obs: MutationObserver | null } | null = null;
      e.setQuizMode = (on: boolean, ...rest: unknown[]) => {
        if (on && !session) {
          const s = { kind: 'quiz' as 'quiz' | 'flash', done: false, obs: null as MutationObserver | null };
          session = s;
          window.setTimeout(() => {
            const side = document.querySelector('.sidebar');
            s.kind = side?.querySelector('[class*="flash" i]') ? 'flash' : 'quiz';
            track(s.kind === 'flash' ? 'fl_start' : 'qz_start');
            if (side) {
              s.obs = new MutationObserver(() => { if (side.querySelector('[class*="result" i], [class*="summary" i], [class*="score" i], [class*="finished" i]')) s.done = true; });
              s.obs.observe(side, { childList: true, subtree: true });
            }
          }, 600);
        } else if (!on && session) {
          const s = session; session = null; s.obs?.disconnect();
          window.setTimeout(() => track((s.kind === 'flash' ? 'fl_' : 'qz_') + (s.done ? 'done' : 'quit')), 0);
        }
        return setQuiz(on, ...rest);
      };
    }

    // frame rate while the model is being moved: frames that come less than 100 ms apart count as continuous movement
    const r = e.renderer;
    if (r?.render) {
      const render = r.render.bind(r);
      let last = 0, frames = 0, sum = 0, done = false;
      r.render = (...args: unknown[]) => {
        const now = performance.now();
        if (!done && last && now - last < 100) {
          frames++; sum += now - last;
          if (frames >= 150) { done = true; const fps = 1000 / (sum / frames); track('fps_' + (fps >= 50 ? 'fp60' : fps >= 25 ? 'fp30' : 'fp15')); }
        }
        last = now;
        return render(...args);
      };
    }
  }, 500);
}

// ---- the page: screens that open, the structure that is selected, searches without result
function watchDom(): void {
  let lastScreen = '', lastScreenAt = 0, lastStruct = '';
  const seenStruct = new Set<string>();
  const SCREEN = '.tl-sheet, .modal, [role="dialog"], [class*="sheet"], [class*="course"], [class*="atlas"]';
  const checkNode = (n: Node): void => {
    if (!(n instanceof HTMLElement)) return;
    const box = n.matches(SCREEN) ? n : n.querySelector(SCREEN);
    if (!box) return;
    if (box.closest('.ex18-back, .ex18-pop, .ex-menu, .osp-note, .osu-note')) return;
    const head = box.querySelector('h1, h2, [class*="title"]');
    const name = slug(head?.textContent ?? '');
    if (name.length < 2) return;
    const now = Date.now();
    if (name === lastScreen && now - lastScreenAt < 3000) return;
    lastScreen = name; lastScreenAt = now;
    track('scr_' + name);
  };
  let timer = 0;
  const structure = (): void => {
    timer = 0;
    const h = document.querySelector('.info-panel .latin-name');
    const name = (h?.childNodes[0]?.textContent ?? '').trim();
    if (!name || name === lastStruct || name.length > 60) return;
    lastStruct = name;
    if (seenStruct.size < 60 && !seenStruct.has(name)) { seenStruct.add(name); trackStructure(name); }
  };
  new MutationObserver((list) => {
    for (const m of list) m.addedNodes.forEach(checkNode);
    if (!timer) timer = window.setTimeout(structure, 400);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // search: counted when the person stops typing; a word is only sent when the list stays empty
  let st = 0;
  document.addEventListener('input', (ev) => {
    const input = ev.target as HTMLInputElement | null;
    if (!input || input.tagName !== 'INPUT' || !input.closest('[class*="search" i], [role="search"], header')) return;
    if (input.closest('.ex18-back, .ex18-pop')) return;
    window.clearTimeout(st);
    st = window.setTimeout(() => {
      const term = input.value.trim().toLowerCase();
      if (term.length < 3) return;
      track('search');
      const results = document.querySelectorAll('[role="option"], [class*="search" i] li, [class*="hit" i]').length;
      if (results === 0 && /^[a-z\u00e0-\u00ff ]{3,24}$/.test(term)) { track('search_empty'); trackEmptySearch(term); }
    }, 1600);
  }, true);
}

// ---- errors: model errors (a model that does not load) and other errors, at most a few per session
function watchErrors(): void {
  const model = /gltf|glb|model|layer|buffer|draco|meshopt/i;
  const note = (kind: 'err_model' | 'err_js' | 'err_load'): void => { if (errCount++ < 5) track(kind); };
  window.addEventListener('error', (ev) => note(model.test(String(ev.message || '')) ? 'err_model' : 'err_js'));
  window.addEventListener('unhandledrejection', (ev) => note(model.test(String((ev as PromiseRejectionEvent).reason)) ? 'err_model' : 'err_js'));
  const osteo = (window as any).osteo;
  if (osteo?.log) {
    const log = osteo.log.bind(osteo);
    osteo.log = (level: string, message: string) => { if (level === 'error') note(model.test(String(message)) ? 'err_model' : 'err_load'); return log(level, message); };
  }
  // a model file that cannot be fetched
  const f = window.fetch.bind(window);
  window.fetch = (...args: Parameters<typeof fetch>) => {
    const url = String(typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url ?? '');
    const p = f(...args);
    if (/\.glb(\?|$)/.test(url)) void p.then((r) => { if (!r.ok) note('err_model'); }).catch(() => note('err_model'));
    return p;
  };
}

export function startUsage(): void {
  if (started) return;
  started = true;
  hookEngine();
  watchDom();
  watchErrors();
}
