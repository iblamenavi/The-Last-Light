import { damp, dampAngle, getGroundHeightAt, normalizeAngle, resolveCameraDistance } from './physics';
import type { BoxCollider, CylinderCollider, MoveInput, PlayerState } from './types';

/**
 * BombSquad-inspired elevated third-person follow camera constants.
 * Pitch angles stay within ~35–50 degrees downward during active gameplay.
 */
export const FOLLOW_CAMERA_MIN_PITCH = 0.61; // ~35 deg
export const FOLLOW_CAMERA_MAX_PITCH = 0.87; // ~50 deg
export const FOLLOW_CAMERA_DEFAULT_PITCH = 0.66; // ~37.8 deg

export const FOLLOW_CAMERA_MIN_DIST = 3.8;
export const FOLLOW_CAMERA_MAX_DIST = 20.0;
export const FOLLOW_CAMERA_DEFAULT_DIST = 11.4;
export const FOLLOW_CAMERA_SPRINT_PULLBACK = 2.25;
export const FOLLOW_CAMERA_LOOK_AHEAD = 2.65; // Places Kael clearly in lower-middle screen area
export const FOLLOW_CAMERA_MANUAL_COOLDOWN = 2.6;

export interface FollowCameraParams {
  yaw: number;
  pitch: number;
  baseDistance: number;
  currentSafeDistance: number;
  sprintOffset: number;
  manualCooldown: number;
}

export function clampFollowPitch(pitch: number): number {
  return Math.max(FOLLOW_CAMERA_MIN_PITCH, Math.min(FOLLOW_CAMERA_MAX_PITCH, pitch));
}

export function clampFollowDistance(dist: number): number {
  return Math.max(FOLLOW_CAMERA_MIN_DIST, Math.min(FOLLOW_CAMERA_MAX_DIST, dist));
}

/**
 * Computes the desired sprint pullback offset based on player horizontal speed.
 * Smoothly zooms slightly farther out when running so upcoming terrain and hazards stay visible.
 */
export function computeSprintPullback(moveSpeed: number): number {
  const walkThreshold = 4.2;
  const runCeiling = 7.65;
  if (moveSpeed <= walkThreshold) return 0;
  const t = Math.min(1, (moveSpeed - walkThreshold) / (runCeiling - walkThreshold));
  // Smooth ease-out curve for comfortable pullback feel
  return FOLLOW_CAMERA_SPRINT_PULLBACK * (t * (2 - t));
}

/**
 * Gradually rotates camera yaw to follow the player's travel direction when moving
 * sideways or turning corners, without snapping, spinning, or fighting manual drags
 * or deliberate backward movement ("S" moves hero toward camera cleanly).
 */
export function stepAutoFollowYaw(
  currentYaw: number,
  player: Pick<PlayerState, 'vx' | 'vz' | 'moveSpeed'>,
  input: Pick<MoveInput, 'forward' | 'right'>,
  manualCooldown: number,
  dt: number
): number {
  if (manualCooldown > 0) return currentYaw;
  if (player.moveSpeed < 1.35) return currentYaw;

  // Don't whip camera around when player deliberately walks/runs straight toward the camera
  const isBackingTowardCamera = input.forward < -0.35 && Math.abs(input.right) < 0.28;
  if (isBackingTowardCamera) return currentYaw;

  // Camera yaw convention: forward look vector is (-sin(yaw), -cos(yaw)).
  // So yaw aligned behind velocity (vx, vz) satisfies atan2(-vx, -vz).
  const travelCamYaw = Math.atan2(-player.vx, -player.vz);
  const diff = normalizeAngle(travelCamYaw - currentYaw);

  // Ignore tiny jitter and suppress extreme sudden 180-degree whips
  if (Math.abs(diff) < 0.06 || Math.abs(diff) > 2.65) return currentYaw;

  // Scale turning speed smoothly by lateral deviation so turns feel natural and calm
  const lateralFactor = Math.min(1, Math.abs(Math.sin(diff)) * 1.15);
  const speedFactor = Math.min(1, player.moveSpeed / 6.5);
  const lambda = 1.15 * lateralFactor * speedFactor;

  return normalizeAngle(dampAngle(currentYaw, travelCamYaw, lambda, dt));
}

export interface FollowDistanceOptions {
  /** Custom walkable terrain sampler (used by Aurelion Coastal World instead of legacy Vareth terraces) */
  extraGroundY?: (x: number, currentY: number, z: number) => number;
  /** Optional ceiling height clamp (e.g. Tidal Grotto cavern roof y <= 6.0) */
  ceilingY?: number | null;
  /** Override minimum obstacle-safe distance */
  minSafeDistance?: number;
  /** Override forward look-ahead distance */
  lookAheadScale?: number;
  /** Parkour vertical pivot offset (crouch/slide/ledge hang) */
  pivotOffsetY?: number;
  /** Optional parkour camera distance pullback (climb/hang/backflip) */
  distanceOffset?: number;
  /** When true, skip legacy Vareth subterranean catacomb heuristic (player.y < -1.1) */
  useCoastalMode?: boolean;
}

/**
 * Steps dynamic sprint pullback and obstacle-safe distance smoothing.
 * Pulls in quickly when approaching walls so geometry never clips, and relaxes
 * smoothly outward when re-entering open areas.
 */
export function stepFollowDistance(
  cam: FollowCameraParams,
  player: Pick<PlayerState, 'x' | 'y' | 'z' | 'moveSpeed'>,
  dt: number,
  boxes?: BoxCollider[],
  cylinders?: CylinderCollider[],
  options?: FollowDistanceOptions
): { safeDistance: number; effectivePitch: number; targetPos: { x: number; y: number; z: number }; lookAt: { x: number; y: number; z: number } } {
  const desiredSprint = computeSprintPullback(player.moveSpeed);
  cam.sprintOffset = damp(cam.sprintOffset, desiredSprint, desiredSprint > cam.sprintOffset ? 2.6 : 1.9, dt);

  const inCatacombs = !options?.useCoastalMode && player.y < -1.1;
  const effectivePitch = inCatacombs ? Math.min(cam.pitch, 0.56) : cam.pitch;
  const distExtra = options?.distanceOffset ?? 0;
  const desiredDist = inCatacombs
    ? Math.min(cam.baseDistance + cam.sprintOffset * 0.45 + distExtra * 0.4, 7.4)
    : cam.baseDistance + cam.sprintOffset + distExtra;

  const cosP = Math.cos(effectivePitch);
  const dirX = Math.sin(cam.yaw) * cosP;
  const dirY = Math.sin(effectivePitch);
  const dirZ = Math.cos(cam.yaw) * cosP;

  // Forward look-ahead places the player near the lower-middle of the screen
  // while keeping generous sightline ahead to read paths, obstacles, and hazards.
  const fwdX = -Math.sin(cam.yaw);
  const fwdZ = -Math.cos(cam.yaw);
  const lookAheadScale = options?.lookAheadScale ?? (inCatacombs ? 1.15 : FOLLOW_CAMERA_LOOK_AHEAD);
  const pivotExtraY = options?.pivotOffsetY ?? 0;
  const lookAt = {
    x: player.x + fwdX * lookAheadScale,
    y: player.y + (inCatacombs ? 0.95 : options?.useCoastalMode ? 1.45 : 1.05) + pivotExtraY,
    z: player.z + fwdZ * lookAheadScale,
  };

  // Raycast obstacle check from player's torso pivot toward desired elevated camera position
  const pivotY = player.y + (options?.useCoastalMode ? 1.85 : 1.45) + pivotExtraY;
  const minDist = options?.minSafeDistance ?? (inCatacombs ? 2.4 : 3.2);
  const obstacleDist = resolveCameraDistance(
    player.x,
    pivotY,
    player.z,
    dirX,
    dirY,
    dirZ,
    desiredDist,
    minDist,
    boxes,
    cylinders
  );

  // Pull in swiftly to prevent clipping; ease outward softly after exiting narrow passages
  const distRate = obstacleDist < cam.currentSafeDistance ? 16.0 : 4.2;
  cam.currentSafeDistance = Math.min(
    obstacleDist,
    damp(cam.currentSafeDistance, obstacleDist, distRate, dt)
  );

  const camX = player.x + dirX * cam.currentSafeDistance;
  const camZ = player.z + dirZ * cam.currentSafeDistance;
  let camY = pivotY + dirY * cam.currentSafeDistance;

  if (inCatacombs) {
    // Keep camera inside subterranean vaulted catacombs below street floor slab
    camY = Math.min(camY, -0.18);
  }

  // Prevent camera from dipping below elevated floor geometry behind the player
  if (options?.extraGroundY) {
    const groundBehind = options.extraGroundY(camX, player.y + 4.0, camZ);
    camY = Math.max(camY, groundBehind + 2.0);
  } else {
    const groundBehind = getGroundHeightAt(camX, camZ, Math.max(player.y, camY - 1.0));
    if (groundBehind > -5.5) {
      camY = Math.max(camY, groundBehind + (inCatacombs ? 1.0 : 1.85));
    }
  }

  if (options?.ceilingY !== undefined && options.ceilingY !== null) {
    camY = Math.min(camY, options.ceilingY);
  }

  return {
    safeDistance: cam.currentSafeDistance,
    effectivePitch,
    targetPos: { x: camX, y: camY, z: camZ },
    lookAt,
  };
}
