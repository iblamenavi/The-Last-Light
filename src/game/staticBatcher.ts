import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface BatchResult {
  mergedGeometries: THREE.BufferGeometry[];
  removedSourceGeometries: THREE.BufferGeometry[];
  sourceMeshesRemoved: number;
  mergedMeshesCreated: number;
}

/**
 * Spatially chunked static geometry batcher.
 *
 * Groups eligible static leaf THREE.Mesh objects inside `targetGroup` by
 * (material.uuid, castShadow, receiveShadow, chunkX, chunkZ) and merges each
 * bucket into a single THREE.Mesh via mergeGeometries().
 *
 * Benefits:
 * - Cuts draw calls & GPU state switches drastically while preserving 100%
 *   identical vertices, normals, UVs, and materials.
 * - Chunking preserves effective Three.js frustum culling across large worlds.
 * - Skips any object in `excludeObjects` (or any descendant of an excluded object),
 *   InstancedMesh, SkinnedMesh, multi-material meshes, and userData.dynamic nodes.
 */
export function batchStaticGroupByMaterial(
  targetGroup: THREE.Group,
  chunkSize = 90,
  excludeObjects?: ReadonlySet<THREE.Object3D>,
  disposeSources = false
): BatchResult {
  targetGroup.updateMatrixWorld(true);
  const invGroupMatrix = targetGroup.matrixWorld.clone().invert();
  const relMatrix = new THREE.Matrix4();
  const worldPos = new THREE.Vector3();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geometries: THREE.BufferGeometry[];
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();

  const isExcluded = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== targetGroup) {
      if (excludeObjects?.has(cur) || cur.userData?.dynamic) return true;
      cur = cur.parent;
    }
    return false;
  };

  const candidates: THREE.Mesh[] = [];
  targetGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (Array.isArray(mesh.material)) return;
    if (!mesh.geometry || !mesh.material) return;
    if (!mesh.visible) return;
    if (isExcluded(obj)) return;
    // Skip meshes that themselves have child objects so child transforms stay intact
    if (obj.children.length > 0) return;

    const geo = mesh.geometry;
    if (!geo.attributes.position || !geo.attributes.normal) return;
    // Only batch geometries sharing standard (pos, normal, optional uv) layout
    const attrCount = Object.keys(geo.attributes).length;
    const hasUv = Boolean(geo.attributes.uv);
    if (hasUv && attrCount !== 3) return;
    if (!hasUv && attrCount !== 2) return;

    candidates.push(mesh);
  });

  for (let i = 0; i < candidates.length; i++) {
    const mesh = candidates[i];
    const mat = mesh.material as THREE.Material;
    const geo = mesh.geometry;
    const hasUv = Boolean(geo.attributes.uv);

    mesh.getWorldPosition(worldPos);
    const cx = Math.floor(worldPos.x / chunkSize);
    const cz = Math.floor(worldPos.z / chunkSize);
    const key = `${mat.uuid}|${hasUv ? 1 : 0}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${cx},${cz}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geometries: [],
        meshes: [],
      };
      buckets.set(key, bucket);
    }

    // Clone geometry into group-local space & normalize to non-indexed so mergeGeometries never fails
    const cloned = geo.index ? geo.toNonIndexed() : geo.clone();
    relMatrix.multiplyMatrices(invGroupMatrix, mesh.matrixWorld);
    cloned.applyMatrix4(relMatrix);

    bucket.geometries.push(cloned);
    bucket.meshes.push(mesh);
  }

  const mergedGeometries: THREE.BufferGeometry[] = [];
  let sourceMeshesRemoved = 0;
  let mergedMeshesCreated = 0;
  const sourceGeosToDispose = new Set<THREE.BufferGeometry>();
  const keptGeos = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      for (const g of bucket.geometries) g.dispose();
      for (const m of bucket.meshes) keptGeos.add(m.geometry);
      continue;
    }

    const merged = mergeGeometries(bucket.geometries, false);
    for (const g of bucket.geometries) g.dispose();

    if (!merged) {
      for (const m of bucket.meshes) keptGeos.add(m.geometry);
      continue;
    }

    merged.computeBoundingSphere();
    merged.computeBoundingBox();

    const mergedMesh = new THREE.Mesh(merged, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.name = `batched_${targetGroup.name || 'group'}_${mergedMeshesCreated}`;
    targetGroup.add(mergedMesh);

    mergedGeometries.push(merged);
    mergedMeshesCreated += 1;

    for (const m of bucket.meshes) {
      sourceGeosToDispose.add(m.geometry);
      m.removeFromParent();
      sourceMeshesRemoved += 1;
    }
  }

  targetGroup.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) keptGeos.add(m.geometry);
  });
  const removedSourceGeometries: THREE.BufferGeometry[] = [];
  for (const g of sourceGeosToDispose) {
    if (!keptGeos.has(g)) {
      removedSourceGeometries.push(g);
      if (disposeSources) g.dispose();
    }
  }

  return { mergedGeometries, removedSourceGeometries, sourceMeshesRemoved, mergedMeshesCreated };
}
