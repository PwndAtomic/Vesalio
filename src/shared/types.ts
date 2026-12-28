import type { Progress, ProgressOp } from './progressModel';
import type { Session } from './sessionModel';
import type { QuizData } from './quizModel';

// Types shared by the main process, the preload script and the renderer.

export type Side = 'dexter' | 'sinister' | 'midline';
export type Difficulty = 'beginner' | 'intermediate' | 'expert';
export type LayerId = 'skeleton' | 'joints' | 'ligaments' | 'muscles' | 'nerves' | 'vessels' | 'organs' | 'insertions' | 'bodyregions' | 'reference';
export type LayerStatus = 'ready' | 'models-missing' | 'not-available';

export interface LocalizedText { nl: string; en: string }

export interface Structure {
  id: string;
  meshName: string;
  /** Virtual structures (joints) have no mesh of their own: they are made of these other structures (their ids). */
  members?: string[];
  /** caput, collum, thorax, abdomen, pelvis, membrum-superius or membrum-inferius (set by the data build). */
  bodyPart?: string;
  latin: string;
  dutch: string;
  dutchSynonyms: string[];
  layer: LayerId;
  region: string;
  category: string;
  side: Side;
  articulations: string[];
  attachments: { origin: string; insertion: string; action?: string } | null;
  course?: string | null;
  innervation: string | null;
  bloodSupply: string | null;
  description: LocalizedText;
  descriptionSource?: string;
  clinicalNote: LocalizedText | null;
  mnemonic: string | null;
  mnemonicLanguage: string | null;
  difficulty: Difficulty;
  /** Optional: 1 = most superficial. Used by the muscle depth slider when the model data provides it. */
  depthLevel?: number;
  verification: string;
}

export interface Landmark {
  id: string;
  latin: string;
  dutch: string;
  structureLatin: string;
  difficulty: Difficulty;
  verification: string;
}

/** Position of a landmark on one structure, in the local space of that structure's model node. */
export interface LandmarkAnchor { local: [number, number, number] }

export interface LayerInfo {
  id: LayerId;
  latin: string;
  dutch: string;
  english: string;
  order: number;
  modelFile: string;
  modelFolder: string;
  availability: string;
  unavailableReason: string | null;
  status: LayerStatus;
  modelUrl: string | null;
  extraModelUrls: string[];
  structures: Structure[];
}

export type AccentName = 'coral' | 'teal' | 'blue' | 'violet' | 'rose' | 'amber' | 'green';

export interface AsTerm { latin: string; english: string }
export interface AsSection { caption: string; bodyPart: string | null; terms: AsTerm[] }
export interface AsPage { url: string; title: string; bodyPart: string | null; sections: AsSection[] }
/** Term lists from anatomystandard.com (CC BY-NC 4.0), downloaded once at build time. */
export interface AnatomyStandardData {
  source: { name: string; url: string; authors: string; license: string; licenseUrl: string; attribution: string; fetchedAt: string };
  pages: AsPage[];
}

export interface Settings {
  language: 'nl' | 'en';
  theme: 'system' | 'dark' | 'light';
  /** latin = Latin only; both = Latin + Dutch; english = Latin + English; dutch = an older value, treated as both. */
  nameDisplay: 'latin' | 'dutch' | 'both' | 'english';
  backdrop: 'mica' | 'acrylic' | 'none';
  accent: AccentName;
  reduceMotion: 'system' | 'on' | 'off';
  onboardingDone: boolean;
  pronunciation: boolean;
  quality: 'eco' | 'low' | 'medium' | 'high';
  sounds: boolean;       // synthesized haptic-style sounds, muted by default
  showFps: boolean;
  oled?: boolean;       // black background in the dark theme, on unless switched off (patch 10)
  compact?: boolean;    // tighter layout (patch 10)
  zoomSpeed?: number;   // computer: zoom speed of the mouse wheel (web-patch9)
  pinchSpeed?: number;  // computer: zoom speed of the touchpad pinch (web-patch9)
  density?: 'compact' | 'normal' | 'roomy'; // view mode (phase 5)
  parallax: boolean;
  cursorGlow: boolean;
  preloadAll: boolean;       // load every layer at start behind the progress bar
  qualityDefaultV2: boolean; // set once: older saved settings are moved to High quality a single time
}

export interface AppConfig {
  modelName: string;
  shortName: string;
  fullName: string;
  fileSafeName: string;
  appId: string;
  version: string;
  dataFolderName: string;
}

export interface Bootstrap {
  config: AppConfig;
  settings: Settings;
  layers: LayerInfo[];
  regions: { id: string; latin: string; dutch: string; english: string; division: string }[];
  /** True when the window can show Mica or Acrylic at all (Windows 11 22H2 or newer); the setting decides whether it is used. */
  micaActive: boolean;
  windowsBuild: number;
  presentationMode: boolean;
  smokeTest: boolean;
  userModelsDir: string;
  dataRoot: string;
  landmarks: Landmark[];
  landmarkAnchors: Record<string, LandmarkAnchor>;
  progress: Progress;
  session: Session | null;
  modelSignatures: Record<string, string>;
  recovered: { settings: string; progress: string; session: string; quiz: string };
  quiz: QuizData;
  anatomyStandard: AnatomyStandardData | null;
}

export interface SmokeResult {
  ok: boolean;
  webgl: boolean;
  rendered: boolean;
  modelsLoaded: string[];
  fallbackSkeleton: boolean;
  triangles: number;
  message: string;
}

export interface OsteoApi {
  bootstrap(): Promise<Bootstrap>;
  setSettings(patch: Partial<Settings>): Promise<Settings>;
  togglePresentation(): Promise<boolean>;
  onPresentationChanged(cb: (on: boolean) => void): () => void;
  openModelsFolder(): Promise<void>;
  log(level: 'info' | 'warn' | 'error', message: string): void;
  smokeResult(result: SmokeResult): void;
  saveLandmarkAnchors(anchors: Record<string, LandmarkAnchor>): Promise<void>;
  saveDutchName(id: string, name: string): Promise<void>;
  saveScreenshot(dataUrl: string): Promise<string | null>;
  progressOp(op: ProgressOp): Promise<Progress>;
  saveSession(session: Session): void;
  exportProgress(): Promise<string | null>;
  importProgress(): Promise<{ ok: boolean; message: string; progress: Progress | null }>;
  cacheSize(): Promise<number>;
  clearCache(): Promise<void>;
  clearHistory(): Promise<Progress>;
  resetApp(): Promise<boolean>;
  getThumbs(keys: string[]): Promise<Record<string, string>>;
  putThumb(key: string, dataUrl: string): Promise<void>;
  saveQuiz(data: QuizData): Promise<void>;
  getLegal(): Promise<LegalBundle>;
  exportQuizPdf(html: string): Promise<string | null>;
}

declare global {
  interface Window { osteo: OsteoApi }
}

export interface CreditEntry {
  id: string;
  kind: 'model' | 'dataset' | 'font' | 'library' | 'terminology' | 'runtime';
  name: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  attribution: string;      // the exact attribution text to show
  bundled: boolean;         // true only if the file is inside this build
  status: string;
  usedFor: string;
}

export interface CreditsFile { schema: 1; app: string; version: string; shareAlikeNote: string; entries: CreditEntry[] }

export interface LegalBundle {
  credits: CreditsFile | null;
  thirdParty: string;
  licenses: { name: string; text: string }[];
}
