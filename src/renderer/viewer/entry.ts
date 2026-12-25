// One selectable anatomical structure inside the 3D scene.
import type * as THREE from 'three';
import type { LayerId, Structure } from '../../shared/types';
import type { Spring } from './spring';

export interface Entry {
  id: string;
  structure: Structure;
  layer: LayerId;
  root: THREE.Object3D;
  meshes: THREE.Mesh[];
  materials: THREE.MeshStandardMaterial[];
  fade: Spring;
  glow: Spring;
  baseLocalPos: THREE.Vector3;
  baseWorldPos: THREE.Vector3;
  baseCenter: THREE.Vector3;
  radius: number;
  effective: number;
  pickable: boolean;
}
