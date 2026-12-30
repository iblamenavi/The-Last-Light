import { getGroundHeightAt } from './physics';
import type { MoveInput, PlayerState, TerraceZone } from './types';

export interface SavedPosition {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface DevModeState {
  enabled: boolean;
  panelOpen: boolean;
  noFallMode: boolean;
  godMode: boolean;
  freeFly: boolean;
  freeCamera: boolean;
  showMarkers: boolean;
  showColliders: boolean;
  showNpcMarkers: boolean;
  disableFog: boolean;
  speedMultiplier: number; // 0.5 .. 4.0
  minimapVisible: boolean;
  minimapZoom: number; // 0.5 .. 3.0
  minimapExpanded: boolean;
  /** Saved position before the most recent teleport (allows instant return!) */
  previousPosition: SavedPosition | null;
  /** Last known safe grounded position for No-Fall rescue */
  lastSafePosition: SavedPosition;
  /** Independent Free-Camera world state */
  freeCam: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
  };
  /** Touch/UI altitude input (-1 down, 0 neutral, +1 up) */
  verticalInput: number;
  /** Damage blocked counter (tracks God Mode / No-Fall protection clearly for testing) */
  preventedFalls: number;
}

export function isDevToolsAvailable(): boolean {
  // Always hidden in production release unless explicitly built with dev flag or ?dev=1 query
  try {
    const metaEnv = (import.meta as unknown as { env?: { DEV?: boolean; VITE_ENABLE_DEV_TOOLS?: string } }).env;
    if (metaEnv?.DEV || metaEnv?.VITE_ENABLE_DEV_TOOLS === '1') return true;
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('dev') === '1';
    }
  } catch {
    // Fallback safe in Node unit tests
  }
  return false;
}

export function createInitialDevModeState(
  spawn: SavedPosition = { x: 0, y: 0, z: 4.5, yaw: Math.PI }
): DevModeState {
  return {
    enabled: true,
    panelOpen: false,
    noFallMode: false,
    godMode: false,
    freeFly: false,
    freeCamera: false,
    showMarkers: true,
    showColliders: false,
    showNpcMarkers: true,
    disableFog: false,
    speedMultiplier: 1.0,
    minimapVisible: true,
    minimapZoom: 1.0,
    minimapExpanded: false,
    previousPosition: null,
    lastSafePosition: { ...spawn },
    freeCam: {
      x: spawn.x,
      y: spawn.y + 8,
      z: spawn.z + 10,
      yaw: 0,
      pitch: -0.35,
    },
    verticalInput: 0,
    preventedFalls: 0,
  };
}

/**
 * Cleanly resets every active developer override back to normal gameplay rules.
 */
export function disableAllDevOverrides(dev: DevModeState): void {
  dev.noFallMode = false;
  dev.godMode = false;
  dev.freeFly = false;
  dev.freeCamera = false;
  dev.showColliders = false;
  dev.disableFog = false;
  dev.speedMultiplier = 1.0;
  dev.verticalInput = 0;
  dev.panelOpen = false;
  dev.minimapExpanded = false;
}

/**
 * Safe teleport helper: saves previous position and snaps Y to exact walkable floor
 * so Kael never drops inside walls or under terrain.
 */
export function applySafeTeleport(
  dev: DevModeState,
  player: PlayerState,
  dest: { x: number; y: number; z: number; yaw: number },
  zones: readonly TerraceZone[]
): void {
  dev.previousPosition = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
  const groundAtDest = getGroundHeightAt(dest.x, dest.z, dest.y + 1.5, zones);
  const safeY = groundAtDest > -5.5 ? groundAtDest : dest.y;

  player.x = dest.x;
  player.y = safeY;
  player.z = dest.z;
  player.yaw = dest.yaw;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.grounded = true;
  player.groundY = safeY;
  player.locomotion = 'idle';

  dev.lastSafePosition = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
}

/**
 * Tracks last safe grounded position and prevents cliff/abyss respawn when No-Fall Mode is active.
 */
export function applyNoFallGuard(dev: DevModeState, player: PlayerState): boolean {
  if (!dev.noFallMode) return false;
  if (player.grounded && player.y >= -4.8) {
    dev.lastSafePosition = { x: player.x, y: player.y, z: player.z, yaw: player.yaw };
    return false;
  }
  if (player.y < -4.9) {
    player.x = dev.lastSafePosition.x;
    player.y = Math.max(dev.lastSafePosition.y + 0.15, dev.lastSafePosition.y);
    player.z = dev.lastSafePosition.z;
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.grounded = true;
    dev.preventedFalls += 1;
    return true;
  }
  return false;
}

/**
 * Free-Fly kinematic movement: ignores gravity AND all world collision boxes so
 * developers can inspect every interior, rooftop, cliff, and underground tunnel.
 */
export function stepFreeFly(
  player: PlayerState,
  input: MoveInput,
  cameraYaw: number,
  verticalInput: number,
  speedMultiplier: number,
  rawDt: number
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const baseSpeed = (input.run ? 22 : 12) * Math.max(0.5, Math.min(4, speedMultiplier));

  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  let vx = (fwdX * input.forward + rightX * input.right);
  let vz = (fwdZ * input.forward + rightZ * input.right);
  const hMag = Math.hypot(vx, vz);
  if (hMag > 1) {
    vx /= hMag;
    vz /= hMag;
  }

  player.vx = vx * baseSpeed;
  player.vz = vz * baseSpeed;
  player.vy = verticalInput * baseSpeed;

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.z += player.vz * dt;
  player.grounded = false;
  player.moveSpeed = Math.hypot(player.vx, player.vz);
  player.locomotion = hMag > 0.08 ? 'walk' : 'idle';
  if (hMag > 0.08) {
    player.yaw = Math.atan2(vx, vz);
  }
}

/**
 * Free-Camera independent 3D movement: leaves Kael completely stationary while
 * the camera flies smoothly across the entire kingdom.
 */
export function stepFreeCamera(
  freeCam: DevModeState['freeCam'],
  input: MoveInput,
  verticalInput: number,
  speedMultiplier: number,
  rawDt: number
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const baseSpeed = (input.run ? 34 : 18) * Math.max(0.5, Math.min(4, speedMultiplier));

  const fwdX = -Math.sin(freeCam.yaw);
  const fwdZ = -Math.cos(freeCam.yaw);
  const rightX = Math.cos(freeCam.yaw);
  const rightZ = -Math.sin(freeCam.yaw);

  let mx = fwdX * input.forward + rightX * input.right;
  let mz = fwdZ * input.forward + rightZ * input.right;
  const hMag = Math.hypot(mx, mz);
  if (hMag > 1) {
    mx /= hMag;
    mz /= hMag;
  }

  freeCam.x += mx * baseSpeed * dt;
  freeCam.z += mz * baseSpeed * dt;
  freeCam.y += verticalInput * baseSpeed * dt;
}
