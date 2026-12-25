// Command palette: a plain command list plus accent-insensitive filtering.
import { normalize } from './searchIndex';

export interface Command {
  id: string;
  title: string;
  hint?: string;       // shortcut text
  keywords: string[];
  run: () => void;
}

export function filterCommands(commands: Command[], query: string, limit = 8): Command[] {
  const q = normalize(query);
  if (!q) return commands.slice(0, limit);
  const scored: { c: Command; s: number }[] = [];
  for (const c of commands) {
    const t = normalize(c.title);
    let s = 0;
    if (t === q) s = 100; else if (t.startsWith(q)) s = 90; else if (t.includes(' ' + q)) s = 75; else if (t.includes(q)) s = 60;
    else if (c.keywords.some((k) => normalize(k).includes(q))) s = 40;
    if (s > 0) scored.push({ c, s });
  }
  return scored.sort((a, b) => b.s - a.s || a.c.title.localeCompare(b.c.title)).slice(0, limit).map((x) => x.c);
}
