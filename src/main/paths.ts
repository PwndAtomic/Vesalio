// Persistent folder structure in %LOCALAPPDATA%\\Vesalio: settings, cache, temp (cleaned on exit), logs, models.
import { app } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import appConfig from '../../app.config.json';

export const smokeTest = process.argv.includes('--smoke-test');

const localAppData = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
// The smoke test uses a throw-away folder so it never touches the user's real data.
export const dataRoot = smokeTest
  ? path.join(os.tmpdir(), appConfig.dataFolderName + '-smoke-' + process.pid)
  : path.join(localAppData, appConfig.dataFolderName);

export const dirs = {
  root: dataRoot,
  userData: path.join(dataRoot, 'userdata'),
  settings: path.join(dataRoot, 'settings'),
  cache: path.join(dataRoot, 'cache'),
  temp: path.join(dataRoot, 'temp'),
  logs: path.join(dataRoot, 'logs'),
  models: path.join(dataRoot, 'models'),
  data: path.join(dataRoot, 'data'),
  progress: path.join(dataRoot, 'progress'),
};

/** Must run before app.ready so Electron keeps all of its own data inside our folder. */
export function configureElectronPaths(): void {
  fs.mkdirSync(dirs.userData, { recursive: true });
  app.setPath('userData', dirs.userData);
  app.setPath('sessionData', path.join(dirs.cache, 'session'));
  app.setPath('temp', dirs.temp);
}

export function ensureDirs(): void {
  for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
  for (const layer of ['skeleton', 'joints', 'ligaments', 'muscles', 'nerves', 'vessels', 'organs', 'insertions', 'bodyregions', 'reference']) {
    fs.mkdirSync(path.join(dirs.models, layer), { recursive: true });
  }
}

/** Removes everything inside the temp folder (called at start and on exit). */
export function cleanTemp(): void {
  try {
    for (const entry of fs.readdirSync(dirs.temp)) {
      fs.rmSync(path.join(dirs.temp, entry), { recursive: true, force: true });
    }
  } catch {
    // The folder may not exist yet or a file may be locked; cleaning is best effort.
  }
}

/** Folder with files shipped inside the app (data/ and models/). */
export function resourceRoot(): string {
  return app.isPackaged ? process.resourcesPath : app.getAppPath();
}

export function rendererRoot(): string {
  return path.join(app.getAppPath(), 'dist', 'renderer');
}

/** Resolves a model file: the user's folder first, then the one shipped with the app. Returns null if neither exists. */
export function resolveModelFile(folder: string, file: string): string | null {
  const candidates = [path.join(dirs.models, folder, file), path.join(resourceRoot(), 'models', folder, file)];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

/** Resolves a data JSON file: the user's override in %LOCALAPPDATA%\\Vesalio\\data first, then the shipped copy. */
export function resolveDataFile(name: string): string {
  const user = path.join(dirs.data, name);
  return fs.existsSync(user) ? user : path.join(resourceRoot(), 'data', name);
}
