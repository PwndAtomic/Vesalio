// Opens a study set from a link (#sz=... or #sv=...), after showing what it contains and asking (point 20 of the plan).
// Nothing is added without a click; the address is cleaned at once, so a reload does not ask again. The texts of the set are put in as text, never as HTML.
// Waits until the welcome dialog is gone (at the latest 30 seconds), like the notice of the statistics does.
import { decodeSession } from './shareCodec';
import { T, el, modal, toast } from './ui18';
import { describeSet, sanitizeSet, type StudySet } from '../../shared/studySet';
import { upsertSet } from '../sets/setStore';

const RE = /[#&]s(v|z)=([A-Za-z0-9_-]+)/;
const nl = (): boolean => (document.documentElement.lang || navigator.language || 'en').toLowerCase().startsWith('nl');

function show(set: StudySet): void {
  modal(T('Studieset ontvangen', 'Study set received'), (body, foot, close) => {
    body.appendChild(el('h3', '', set.title));
    if (set.description) body.appendChild(el('p', '', set.description));
    body.appendChild(el('p', 'muted', describeSet(set, nl())));
    if (set.author) body.appendChild(el('p', 'muted small', T('Gemaakt door', 'Made by') + ': ' + set.author));
    if (set.cases.some((c) => !c.reviewed)) body.appendChild(el('p', 'muted small', T('Een deel van de casussen is niet als nagekeken gemarkeerd.', 'Some of the cases are not marked as reviewed.')));
    const cancel = el('button', 'chip', T('Annuleren', 'Cancel')); cancel.type = 'button'; cancel.addEventListener('click', close);
    const add = el('button', 'primary', T('Toevoegen aan mijn sets', 'Add to my sets')); add.type = 'button';
    add.addEventListener('click', () => {
      const r = upsertSet(set);
      toast(r === 'added' ? T('Toegevoegd: zie Quiz, Sets', 'Added: see Quiz, Sets')
        : r === 'updated' ? T('Bijgewerkt naar een nieuwere versie', 'Updated to a newer version')
        : r === 'same' ? T('Deze set had je al', 'You already have this set')
        : r === 'older' ? T('Je hebt al een nieuwere versie', 'You already have a newer version')
        : T('Opslaan is niet gelukt', 'Saving did not work'));
      close();
    });
    foot.append(cancel, add);
  });
}

async function start(): Promise<void> {
  const m = RE.exec(location.hash);
  if (!m) return;
  const set = sanitizeSet(await decodeSession(m[1]!, m[2]!));
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
  if (!set) { toast(T('Deze link met een studieset is beschadigd.', 'This study set link is damaged.')); return; }
  const t0 = Date.now();
  const tick = (): void => { if (!document.querySelector('.modal-backdrop, .ex18-back') || Date.now() - t0 > 30000) show(set); else window.setTimeout(tick, 1000); };
  window.setTimeout(tick, 1200);
}

if (RE.test(location.hash)) {
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => { void start(); }, { once: true });
}
