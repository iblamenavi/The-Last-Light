import type * as THREE from 'three';

export interface EulerTriplet {
  x: number;
  y: number;
  z: number;
}

export interface CharacterStats {
  meshes: number;
  triangles: number;
}

/**
 * Unified rig contract shared by all official THE ABYSSAL SOUL characters
 * (and ready for Phase B live-world integration & 3-player remote hero sync).
 */
export interface HeroRig<
  TPose extends string = string,
  TExpr extends string = string,
  TForm extends string = string,
  TMagic extends string = string,
> {
  readonly id: 'laringa' | 'mota' | 'chawn' | 'byakko';
  root: THREE.Group;
  bodyPivot: THREE.Group;
  getForm: () => TForm;
  setForm: (form: TForm, instant?: boolean) => void;
  getPose: () => TPose;
  setPose: (pose: TPose, instant?: boolean) => void;
  getExpression: () => TExpr;
  setExpression: (expr: TExpr, instant?: boolean) => void;
  getMagic: () => TMagic;
  setMagic: (magic: TMagic) => void;
  updateAnimation: (time: number, dt: number) => void;
  getJointNames: () => string[];
  getStats: () => CharacterStats;
  dispose: () => void;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpTriplet(a: EulerTriplet, b: EulerTriplet, t: number): EulerTriplet {
  return {
    x: lerpNum(a.x, b.x, t),
    y: lerpNum(a.y, b.y, t),
    z: lerpNum(a.z, b.z, t),
  };
}

export function applyTriplet(obj: THREE.Object3D, e: EulerTriplet): void {
  obj.rotation.set(e.x, e.y, e.z);
}

export function isFiniteTriplet(e: EulerTriplet): boolean {
  return Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.z);
}

export function zeroTriplet(): EulerTriplet {
  return { x: 0, y: 0, z: 0 };
}

export function createTrackedResources(root: THREE.Object3D) {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const tex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const getStats = (): CharacterStats => {
    let meshes = 0;
    let triangles = 0;
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        meshes += 1;
        const g = m.geometry;
        if (g.index) {
          triangles += g.index.count / 3;
        } else {
          const pos = g.getAttribute('position');
          if (pos) triangles += pos.count / 3;
        }
      }
    });
    return { meshes, triangles: Math.round(triangles) };
  };

  const dispose = (): void => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return { geo, mat, tex, getStats, dispose };
}
