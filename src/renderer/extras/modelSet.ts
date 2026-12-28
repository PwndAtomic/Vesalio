// Which anatomy model the person uses (Settings: Z-Anatomy or BodyParts3D) and which model files belong to it.
// "Save everything for offline use" only needs the files of the model that is in use: the other set is not downloaded (it is the biggest part of the site).
export type ModelSet = 'z-anatomy' | 'bodyparts3d';
const KEY = 'osteo.modelSet'; // the same key as extras/modelSwitch.ts

export function activeModelSet(storage?: Pick<Storage, 'getItem'> | null): ModelSet {
  try {
    const s = storage === undefined ? localStorage : storage;
    return s?.getItem(KEY) === 'bodyparts3d' ? 'bodyparts3d' : 'z-anatomy';
  } catch { return 'z-anatomy'; }
}

/** The files of the manifest without the files of the OTHER model set. Files of neither set are kept. */
export function filesForSet(files: string[], set: ModelSet): string[] {
  const other = set === 'bodyparts3d' ? 'z-anatomy' : 'bodyparts3d-set';
  return files.filter((f) => !f.split('/').includes(other));
}
