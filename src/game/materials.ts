import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface GameMaterialLibrary {
  // Environment
  flagstone: THREE.MeshStandardMaterial;
  flagstoneTrim: THREE.MeshStandardMaterial;
  wallStone: THREE.MeshStandardMaterial;
  pillarStone: THREE.MeshStandardMaterial;
  mossStone: THREE.MeshStandardMaterial;
  cliffRock: THREE.MeshStandardMaterial;
  distantCastle: THREE.MeshStandardMaterial;
  ironForged: THREE.MeshStandardMaterial;
  woodAged: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  // Kael Veyron
  skinWarm: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;
  eyeGlow: THREE.MeshBasicMaterial;
  royalArmor: THREE.MeshStandardMaterial;
  royalArmorTrim: THREE.MeshStandardMaterial;
  undercloth: THREE.MeshStandardMaterial;
  leatherDark: THREE.MeshStandardMaterial;
  crimsonScarf: THREE.MeshStandardMaterial;
  crimsonAccent: THREE.MeshStandardMaterial;
  shadowCarapace: THREE.MeshStandardMaterial;
  bladeSteel: THREE.MeshStandardMaterial;
  bladeShadow: THREE.MeshStandardMaterial;
  shadowEcho: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterials(tex: ProceduralTextureSet): GameMaterialLibrary {
  // Environment — rich moody dark-fantasy weathered stone (readable twilight slate, ZERO chalk white!)
  const flagstone = new THREE.MeshStandardMaterial({
    color: 0x6f7582,
    map: tex.flagstoneAlbedo,
    bumpMap: tex.flagstoneBump,
    bumpScale: 0.065,
    roughnessMap: tex.flagstoneRough,
    roughness: 0.86,
    metalness: 0.05,
  });

  const flagstoneTrim = new THREE.MeshStandardMaterial({
    color: 0x5c6270,
    map: tex.wallAlbedo,
    bumpMap: tex.wallBump,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.06,
  });

  const wallStone = new THREE.MeshStandardMaterial({
    color: 0x646a78,
    map: tex.wallAlbedo,
    bumpMap: tex.wallBump,
    bumpScale: 0.075,
    roughness: 0.9,
    metalness: 0.04,
  });

  const pillarStone = new THREE.MeshStandardMaterial({
    color: 0x5c616e,
    map: tex.wallAlbedo,
    bumpMap: tex.wallBump,
    bumpScale: 0.06,
    roughness: 0.85,
    metalness: 0.05,
  });

  const mossStone = new THREE.MeshStandardMaterial({
    color: 0x263827,
    roughness: 0.96,
    metalness: 0.0,
  });

  const cliffRock = new THREE.MeshStandardMaterial({
    color: 0x454b58,
    map: tex.cliffAlbedo,
    roughness: 0.95,
    metalness: 0.02,
  });

  const distantCastle = new THREE.MeshStandardMaterial({
    color: 0x1b2130,
    roughness: 0.92,
    metalness: 0.05,
  });

  const ironForged = new THREE.MeshStandardMaterial({
    color: 0x2d3038,
    roughness: 0.48,
    metalness: 0.78,
  });

  const woodAged = new THREE.MeshStandardMaterial({
    color: 0x806a56,
    map: tex.woodAlbedo,
    bumpMap: tex.woodBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: tex.contactShadow,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  // Kael Veyron — blackened royal steel (dark satin, not blinding chrome), antique bronze, rich crimson cloth
  const skinWarm = new THREE.MeshStandardMaterial({
    color: 0xb98d77,
    roughness: 0.66,
    metalness: 0.0,
  });

  const hairDark = new THREE.MeshStandardMaterial({
    color: 0x171419,
    roughness: 0.62,
    metalness: 0.08,
  });

  const eyeGlow = new THREE.MeshBasicMaterial({
    color: 0xf4c97a,
  });

  const royalArmor = new THREE.MeshStandardMaterial({
    color: 0x4d5361,
    map: tex.armorAlbedo,
    bumpMap: tex.armorBump,
    bumpScale: 0.035,
    roughness: 0.42,
    metalness: 0.72,
  });

  const royalArmorTrim = new THREE.MeshStandardMaterial({
    color: 0x9c7646,
    roughness: 0.34,
    metalness: 0.85,
  });

  const undercloth = new THREE.MeshStandardMaterial({
    color: 0x1f2128,
    roughness: 0.94,
    metalness: 0.02,
  });

  const leatherDark = new THREE.MeshStandardMaterial({
    color: 0x2b1e19,
    roughness: 0.74,
    metalness: 0.05,
  });

  const crimsonScarf = new THREE.MeshStandardMaterial({
    color: 0x99262c,
    map: tex.clothAlbedo,
    bumpMap: tex.clothBump,
    bumpScale: 0.035,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const crimsonAccent = new THREE.MeshStandardMaterial({
    color: 0xa11f26,
    emissive: 0x5c0e13,
    emissiveIntensity: 0.85,
    roughness: 0.38,
    metalness: 0.2,
  });

  const shadowCarapace = new THREE.MeshStandardMaterial({
    color: 0x241d26,
    map: tex.shadowArmAlbedo,
    emissiveMap: tex.shadowArmEmissive,
    emissive: 0xff3b2f,
    emissiveIntensity: 1.05,
    roughness: 0.4,
    metalness: 0.46,
  });

  const bladeSteel = new THREE.MeshStandardMaterial({
    color: 0xaab4c4,
    roughness: 0.22,
    metalness: 0.9,
  });

  const bladeShadow = new THREE.MeshStandardMaterial({
    color: 0x201824,
    emissive: 0x8f1a20,
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.82,
  });

  const shadowEcho = new THREE.MeshBasicMaterial({
    color: 0x050509,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const all: THREE.Material[] = [
    flagstone,
    flagstoneTrim,
    wallStone,
    pillarStone,
    mossStone,
    cliffRock,
    distantCastle,
    ironForged,
    woodAged,
    contactShadow,
    skinWarm,
    hairDark,
    eyeGlow,
    royalArmor,
    royalArmorTrim,
    undercloth,
    leatherDark,
    crimsonScarf,
    crimsonAccent,
    shadowCarapace,
    bladeSteel,
    bladeShadow,
    shadowEcho,
  ];

  return {
    flagstone,
    flagstoneTrim,
    wallStone,
    pillarStone,
    mossStone,
    cliffRock,
    distantCastle,
    ironForged,
    woodAged,
    contactShadow,
    skinWarm,
    hairDark,
    eyeGlow,
    royalArmor,
    royalArmorTrim,
    undercloth,
    leatherDark,
    crimsonScarf,
    crimsonAccent,
    shadowCarapace,
    bladeSteel,
    bladeShadow,
    shadowEcho,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}
