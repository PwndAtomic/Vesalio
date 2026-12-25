// Builds the printable quiz report (HTML for PDF export). All text is escaped; the document has no scripts.
import type { Outcome } from '../../shared/quizModel';

export interface ReportLine { question: string; latin: string; dutch: string; synonyms: string[]; outcome: Outcome; given: string | null }
export interface ReportInput {
  appName: string;
  title: string;
  date: string;
  summary: [string, string][];
  mistakesTitle: string;
  lines: ReportLine[];
  labels: { yourAnswer: string; correctAnswer: string; synonyms: string; outcome: Record<Outcome, string>; noMistakes: string };
  disclaimer: string;
}

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function buildReportHtml(r: ReportInput): string {
  const rows = r.lines.map((l) => `<tr><td>${esc(l.question)}</td><td><strong>${esc(l.latin)}</strong><br>${esc(l.dutch)}${l.synonyms.length ? `<br><small>${esc(r.labels.synonyms)}: ${esc(l.synonyms.join(', '))}</small>` : ''}</td>`
    + `<td>${l.given ? esc(l.given) : '&ndash;'}</td><td class="o-${l.outcome}">${esc(r.labels.outcome[l.outcome])}</td></tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(r.title)}</title>
<style>body{font:13px/1.45 "Segoe UI",Arial,sans-serif;color:#12161c;margin:0;padding:8px}h1{font-size:22px;margin:0 0 2px}h2{font-size:15px;margin:22px 0 8px}.sub{color:#465060;margin-bottom:14px}
.cards{display:flex;flex-wrap:wrap;gap:8px}.card{border:1px solid #ccd2da;border-radius:10px;padding:8px 14px;min-width:120px}.card b{display:block;font-size:20px}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #dde2e8;text-align:left;vertical-align:top;padding:6px 8px}th{font-size:11px;text-transform:uppercase;color:#465060}
.o-correct{color:#17683a;font-weight:600}.o-wrong,.o-timeout,.o-skipped{color:#b3261e;font-weight:600}small{color:#465060}.foot{margin-top:22px;color:#465060;font-size:11px}</style></head><body>
<h1>${esc(r.title)}</h1><div class="sub">${esc(r.appName)} &middot; ${esc(r.date)}</div>
<div class="cards">${r.summary.map(([k, v]) => `<div class="card"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>
<h2>${esc(r.mistakesTitle)}</h2>
${r.lines.length === 0 ? `<p>${esc(r.labels.noMistakes)}</p>` : `<table><thead><tr><th></th><th>${esc(r.labels.correctAnswer)}</th><th>${esc(r.labels.yourAnswer)}</th><th></th></tr></thead><tbody>${rows}</tbody></table>`}
<div class="foot">${esc(r.disclaimer)}</div></body></html>`;
}
