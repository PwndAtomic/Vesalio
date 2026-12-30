// State that the viewer engine publishes to the React UI.
import type { Difficulty, LayerId } from '../../shared/types';
import type { Crumb, FocusTarget } from './regionIndex';

export type ZoomLevel = 'body' | 'region' | 'structure' | 'detail';
export type Quality = 'high' | 'balanced' | 'low' | 'eco';
export type PresetId = 'skeleton' | 'muscles' | 'neurovascular' | 'full';
export type DetailMode = 'auto' | 'full' | 'overview';
export type ClipAxis = 'x' | 'y' | 'z';

export interface LayerState {
  id: LayerId;
  visible: boolean;
  opacity: number;
  load: 'idle' | 'loading' | 'loaded' | 'error' | 'unavailable';
  triangles: number;
  trianglesLod: number;
  structures: number;
  unmapped: number;
  hasDepthLevels: boolean;
  error: string | null;
}

export interface ToolState {
  anatomyGroupsOff?: string[];
  structureOpacity?: Record<string,number>;
  xray: boolean;
  transparency: number;          // 0 = opaque, 1 = fully transparent
  explodePlaying: boolean;
  detailMode: DetailMode;
  musclePeel: number; // number of classified superficial planes removed
  hideUnclassifiedMuscles: boolean;
  clipScope: 'body' | 'selection';
  explode: number;               // 0..1
  clipEnabled: boolean;
  clipAxis: ClipAxis;
  clipPosition: number;          // -1..1 across the body
  clipFlip: boolean;
  labels: boolean;
  labelLayers: Record<string, boolean>;
  labelCategoriesOff: string[];
  difficulty: Difficulty;
  difficultyHidesModel: boolean;
  muscleDepth: number; fascia: boolean;           // highest depth level shown (1..maxDepth)
  landmarks: boolean;
  ambientOcclusion: boolean;
  bodyPart: string | null;       // show only this part of the body (see shared/bodyParts.ts)
  autoZoom: boolean;             // the camera moves to a structure when it is selected
  exposure: number;              // experimental: brightness of the picture
  fov: number;                   // experimental: field of view in degrees
  autoRotate: boolean;           // experimental: slow turntable
  wireframe: boolean;            // experimental: show the mesh
  shadows: boolean;              // soft shadows on the floor and between parts
}

export interface LandmarkEntry {
  key: string;                   // landmarkId@structureId
  latin: string;
  structureId: string;
  placed: boolean;
}

export interface ViewerState {
  ready: boolean;
  layers: LayerState[];
  focus: FocusTarget;
  crumbs: Crumb[];
  canBack: boolean;
  canForward: boolean;
  selectionId: string | null;
  hiddenCount: number;
  isolated: boolean;
  zoom: ZoomLevel;
  tools: ToolState;
  maxMuscleDepth: number;
  stats: { fps: number; trianglesVisible: number; drawCalls: number; quality: Quality; frameMs: number };
  landmarkList: LandmarkEntry[];
  landmarkEditKey: string | null;
  notice: string | null;
  preload: { active: boolean; done: number; total: number; label: string };
}

export const DEFAULT_TOOLS: ToolState = {
  anatomyGroupsOff: [], xray: false, transparency: 0, explodePlaying: false, detailMode: 'auto', musclePeel: 0, hideUnclassifiedMuscles: false, clipScope: 'body', explode: 0, clipEnabled: false, clipAxis: 'x', clipPosition: 0, clipFlip: false,
  labels: true, labelLayers: {}, labelCategoriesOff: [], difficulty: 'expert', difficultyHidesModel: false,
  muscleDepth: 99, fascia: false, landmarks: true, ambientOcclusion: false, bodyPart: null, autoZoom: true, exposure: 1, fov: 32, autoRotate: false, wireframe: false, shadows: false,
};
