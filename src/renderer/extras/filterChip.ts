// A chip that says why the model looks incomplete (point 8 of the plan): a chosen body part, an isolated structure or hidden structures.
// One button, "Show all", takes all three away. Not on the phone (Study there has its own body selector) and not during a quiz.
// The engine tells the page only through its own state; this checks it four times a second, which costs nothing while nothing changes.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { BODY_PARTS } from '../../shared/bodyParts';
import { T, isNl } from './ui18';

const isPhone = (): boolean => !!document.querySelector('.app.phone');

export function startFilterChip(e: any): void {
  if (e.__vsChip) return;
  e.__vsChip = true;
  const chip = document.createElement('div');
  chip.className = 'vs-filter-chip';
  chip.setAttribute('role', 'status');
  chip.hidden = true;
  const label = document.createElement('span');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip';
  btn.textContent = T('Alles tonen', 'Show all');
  btn.addEventListener('click', () => {
    try { e.setTools?.({ bodyPart: null }); e.showAll?.(); } catch { /* the viewer is not ready */ }
  });
  chip.append(label, btn);

  let last = '\u0000';
  window.setInterval(() => {
    const quiz = document.body.classList.contains('qz-open');
    const parts: string[] = [];
    const bp = e.tools?.bodyPart;
    if (bp) { const p = BODY_PARTS.find((x) => x.id === bp); parts.push(p ? (isNl() ? p.dutch : p.english) : String(bp)); }
    if (e.isolatedIds) parts.push(T('Geïsoleerd', 'Isolated'));
    const h: number = e.hidden?.size ?? 0;
    if (h > 0) parts.push(`${h} ${T('verborgen', 'hidden')}`);
    const text = quiz || isPhone() ? '' : parts.join(' · ');
    if (text === last) return;
    last = text;
    if (text) {
      const host = document.querySelector('.stage');
      if (host && !chip.isConnected) host.appendChild(chip);
    }
    label.textContent = text;
    chip.hidden = !text;
  }, 250);
}
