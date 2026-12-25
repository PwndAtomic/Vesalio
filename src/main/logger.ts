// Rotating file logger: vesalio.log, rotated at 1 MB, keeping 5 old files.
import fs from 'node:fs';
import path from 'node:path';
import { dirs } from './paths';

const MAX_BYTES = 1024 * 1024;
const KEEP = 5;
const file = () => path.join(dirs.logs, 'vesalio.log');

function rotate(): void {
  try {
    if (!fs.existsSync(file()) || fs.statSync(file()).size < MAX_BYTES) return;
    const oldest = path.join(dirs.logs, `vesalio.${KEEP}.log`);
    if (fs.existsSync(oldest)) fs.rmSync(oldest);
    for (let i = KEEP - 1; i >= 1; i--) {
      const from = path.join(dirs.logs, `vesalio.${i}.log`);
      if (fs.existsSync(from)) fs.renameSync(from, path.join(dirs.logs, `vesalio.${i + 1}.log`));
    }
    fs.renameSync(file(), path.join(dirs.logs, 'vesalio.1.log'));
  } catch {
    // Logging must never crash the app.
  }
}

export function log(level: 'info' | 'warn' | 'error', message: string): void {
  const line = `${new Date().toISOString()} [${level.toUpperCase()}] ${message.slice(0, 4000)}\n`;
  try {
    fs.mkdirSync(dirs.logs, { recursive: true });
    rotate();
    fs.appendFileSync(file(), line, 'utf8');
  } catch {
    // Ignore write errors.
  }
  if (process.env.OSTEO_VERBOSE || smokeEcho) process.stdout.write(line);
}

let smokeEcho = false;
export function echoToConsole(on: boolean): void { smokeEcho = on; }
