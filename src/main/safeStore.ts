// JSON store that never loses everything: atomic writes, automatic backups before each write (3 generations),
// and recovery from a corrupted file by falling back to the newest valid backup.
import fs from 'node:fs';

export type Recovery = 'none' | 'backup' | 'defaults';

export class SafeJsonStore<T> {
  constructor(
    private readonly file: string,
    private readonly defaults: () => T,
    private readonly validate: (raw: unknown) => T | null,
    private readonly keep = 3,
  ) {}

  private bak(i: number): string { return `${this.file}.bak${i}`; }

  read(): { value: T; recovered: Recovery } {
    const candidates = [this.file, ...Array.from({ length: this.keep }, (_, i) => this.bak(i + 1))];
    const existed = candidates.some((f) => fs.existsSync(f));
    for (let i = 0; i < candidates.length; i++) {
      const f = candidates[i];
      if (!fs.existsSync(f)) continue;
      try {
        const value = this.validate(JSON.parse(fs.readFileSync(f, 'utf8')));
        if (value !== null) {
          if (i > 0) this.quarantine();
          return { value, recovered: i > 0 ? 'backup' : 'none' };
        }
      } catch { /* corrupt: try the next candidate */ }
    }
    if (fs.existsSync(this.file)) this.quarantine();
    return { value: this.defaults(), recovered: existed ? 'defaults' : 'none' };
  }

  /** Moves a corrupt main file aside (kept for inspection, at most 3 copies). */
  private quarantine(): void {
    try {
      if (fs.existsSync(this.file)) fs.renameSync(this.file, `${this.file}.corrupt-${Date.now()}`);
      const dir = this.file.replace(/[\\/][^\\/]+$/, '');
      const base = this.file.slice(dir.length + 1);
      const old = fs.readdirSync(dir).filter((n) => n.startsWith(base + '.corrupt-')).sort();
      for (const n of old.slice(0, Math.max(0, old.length - 3))) fs.rmSync(`${dir}/${n}`, { force: true });
    } catch { /* best effort */ }
  }

  write(value: T): void {
    const json = JSON.stringify(value, null, 1);
    const tmp = this.file + '.tmp';
    if (fs.existsSync(this.file)) {
      // Rotate backups, then copy the current file to .bak1 before it is replaced.
      fs.rmSync(this.bak(this.keep), { force: true });
      for (let i = this.keep - 1; i >= 1; i--) if (fs.existsSync(this.bak(i))) fs.renameSync(this.bak(i), this.bak(i + 1));
      fs.copyFileSync(this.file, this.bak(1));
    }
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, json); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, this.file);
  }

  /** Deletes the file and all its backups. */
  destroy(): void {
    for (const f of [this.file, this.file + '.tmp', ...Array.from({ length: this.keep }, (_, i) => this.bak(i + 1))]) fs.rmSync(f, { force: true });
  }
}
