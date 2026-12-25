// Draws the quiz result as a PNG (canvas) for "export as image".
import type { ReportInput } from './report';

export function drawReportImage(r: ReportInput): string {
  const W = 1200, pad = 48, rowH = 64;
  const rows = Math.max(1, r.lines.length);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = 260 + rows * rowH + 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  const font = '"Inter Variable", "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#12161c'; ctx.font = `700 34px ${font}`; ctx.fillText(r.title, pad, 78);
  ctx.fillStyle = '#465060'; ctx.font = `400 18px ${font}`; ctx.fillText(`${r.appName} · ${r.date}`, pad, 108);
  r.summary.forEach(([k, v], i) => {
    const x = pad + i * 210;
    ctx.strokeStyle = '#ccd2da'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, 132, 190, 74, 14); ctx.stroke();
    ctx.fillStyle = '#465060'; ctx.font = `500 14px ${font}`; ctx.fillText(k, x + 14, 156);
    ctx.fillStyle = '#12161c'; ctx.font = `700 26px ${font}`; ctx.fillText(v, x + 14, 190);
  });
  ctx.fillStyle = '#12161c'; ctx.font = `700 20px ${font}`; ctx.fillText(r.mistakesTitle, pad, 252);
  if (r.lines.length === 0) { ctx.fillStyle = '#17683a'; ctx.font = `500 18px ${font}`; ctx.fillText(r.labels.noMistakes, pad, 292); }
  r.lines.forEach((l, i) => {
    const y = 272 + i * rowH;
    ctx.strokeStyle = '#dde2e8'; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
    ctx.fillStyle = '#12161c'; ctx.font = `600 18px ${font}`; ctx.fillText(l.latin, pad, y + 26);
    ctx.fillStyle = '#465060'; ctx.font = `400 15px ${font}`; ctx.fillText(l.dutch + (l.synonyms.length ? ` · ${l.synonyms.join(', ')}` : ''), pad, y + 48);
    ctx.fillStyle = '#b3261e'; ctx.font = `500 16px ${font}`; ctx.fillText(`${r.labels.outcome[l.outcome]}${l.given ? ` · ${r.labels.yourAnswer}: ${l.given}` : ''}`, 560, y + 38);
  });
  ctx.fillStyle = '#465060'; ctx.font = `400 14px ${font}`; ctx.fillText(r.disclaimer, pad, canvas.height - 28);
  return canvas.toDataURL('image/png');
}
