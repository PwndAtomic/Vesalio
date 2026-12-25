// Preload script: exposes a small, explicit API to the renderer (context isolation + sandbox stay on).
import { contextBridge, ipcRenderer } from 'electron';
import type { LandmarkAnchor, OsteoApi, Settings, SmokeResult } from '../shared/types';
import type { ProgressOp } from '../shared/progressModel';
import type { Session } from '../shared/sessionModel';
import type { QuizData } from '../shared/quizModel';

const api: OsteoApi = {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  setSettings: (patch: Partial<Settings>) => ipcRenderer.invoke('settings:set', patch),
  togglePresentation: () => ipcRenderer.invoke('window:presentation'),
  onPresentationChanged: (cb) => {
    const handler = (_e: unknown, on: boolean) => cb(on);
    ipcRenderer.on('presentation-changed', handler);
    return () => { ipcRenderer.removeListener('presentation-changed', handler); };
  },
  openModelsFolder: () => ipcRenderer.invoke('models:openFolder'),
  log: (level, message) => ipcRenderer.send('log:write', level, message),
  smokeResult: (result: SmokeResult) => ipcRenderer.send('smoke:result', result),
  saveLandmarkAnchors: (anchors: Record<string, LandmarkAnchor>) => ipcRenderer.invoke('landmarks:save', anchors),
  saveDutchName: (id: string, name: string) => ipcRenderer.invoke('dutch:save', id, name),
  saveScreenshot: (dataUrl: string) => ipcRenderer.invoke('screenshot:save', dataUrl),
  progressOp: (op: ProgressOp) => ipcRenderer.invoke('progress:op', op),
  saveSession: (session: Session) => { ipcRenderer.send('session:save', session); },
  exportProgress: () => ipcRenderer.invoke('progress:export'),
  importProgress: () => ipcRenderer.invoke('progress:import'),
  cacheSize: () => ipcRenderer.invoke('cache:size'),
  clearCache: () => ipcRenderer.invoke('cache:clear'),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  resetApp: () => ipcRenderer.invoke('app:reset'),
  getThumbs: (keys: string[]) => ipcRenderer.invoke('thumbs:get', keys),
  putThumb: (key: string, dataUrl: string) => ipcRenderer.invoke('thumbs:put', key, dataUrl),
  saveQuiz: (data: QuizData) => ipcRenderer.invoke('quiz:save', data),
  getLegal: () => ipcRenderer.invoke('legal:get'),
  exportQuizPdf: (html: string) => ipcRenderer.invoke('quiz:pdf', html),
};

contextBridge.exposeInMainWorld('osteo', api);
