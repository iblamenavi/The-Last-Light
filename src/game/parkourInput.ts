/**
 * Pure Unified Input State Helper (SF-0)
 *
 * Centralizes hold/release/cancel/blur tracking across:
 *   - PC keyboard (KeyX parkour, KeyQ block foundation)
 *   - PC right-click hold (parkourHeld parity; contextmenu suppressed on canvas)
 *   - Android/mobile multi-touch keycaps (X, Q, etc.)
 *
 * Kept strictly pure (zero DOM/Three.js imports) so input edge cases
 * (simultaneous inputs, pointer cancellation, focus loss) are unit-tested cleanly.
 */

export interface ParkourActionInputState {
  keyXHeld: boolean;
  virtualParkourHeld: boolean;
  rightMouseParkourHeld: boolean;
  rightMousePointerId: number | null;
  parkourQueued: boolean;
  keyQHeld: boolean;
  virtualBlockHeld: boolean;
  blockQueued: boolean;
}

export function createInitialParkourActionInputState(): ParkourActionInputState {
  return {
    keyXHeld: false,
    virtualParkourHeld: false,
    rightMouseParkourHeld: false,
    rightMousePointerId: null,
    parkourQueued: false,
    keyQHeld: false,
    virtualBlockHeld: false,
    blockQueued: false,
  };
}

export function isParkourHeld(state: ParkourActionInputState): boolean {
  return state.keyXHeld || state.virtualParkourHeld || state.rightMouseParkourHeld;
}

export function isBlockHeld(state: ParkourActionInputState): boolean {
  return state.keyQHeld || state.virtualBlockHeld;
}

export function setKeyXState(
  state: ParkourActionInputState,
  pressed: boolean,
  canQueue: boolean
): void {
  if (pressed && !state.keyXHeld && canQueue) {
    state.parkourQueued = true;
  }
  state.keyXHeld = pressed;
}

export function setVirtualParkourState(
  state: ParkourActionInputState,
  pressed: boolean
): void {
  if (pressed && !state.virtualParkourHeld) {
    state.parkourQueued = true;
  }
  state.virtualParkourHeld = pressed;
}

export function handleRightClickDown(
  state: ParkourActionInputState,
  pointerId: number,
  button: number,
  pointerType: string,
  canQueue: boolean
): boolean {
  if (button !== 2 || pointerType === 'touch') return false;
  if (!state.rightMouseParkourHeld && canQueue) {
    state.parkourQueued = true;
  }
  state.rightMouseParkourHeld = true;
  state.rightMousePointerId = pointerId;
  return true;
}

export function handleRightClickRelease(
  state: ParkourActionInputState,
  pointerId: number,
  button?: number
): boolean {
  const matchesPointer =
    state.rightMousePointerId !== null && state.rightMousePointerId === pointerId;
  const matchesButton = state.rightMouseParkourHeld && button === 2;
  if (!matchesPointer && !matchesButton) return false;
  state.rightMouseParkourHeld = false;
  state.rightMousePointerId = null;
  return true;
}

export function setKeyQState(
  state: ParkourActionInputState,
  pressed: boolean,
  canQueue: boolean
): void {
  if (pressed && !state.keyQHeld && canQueue) {
    state.blockQueued = true;
  }
  state.keyQHeld = pressed;
}

export function setVirtualBlockState(
  state: ParkourActionInputState,
  pressed: boolean
): void {
  if (pressed && !state.virtualBlockHeld) {
    state.blockQueued = true;
  }
  state.virtualBlockHeld = pressed;
}

export function consumeParkourQueued(state: ParkourActionInputState): boolean {
  const val = state.parkourQueued;
  state.parkourQueued = false;
  return val;
}

export function consumeBlockQueued(state: ParkourActionInputState): boolean {
  const val = state.blockQueued;
  state.blockQueued = false;
  return val;
}

export function resetParkourActionInputs(state: ParkourActionInputState): void {
  state.keyXHeld = false;
  state.virtualParkourHeld = false;
  state.rightMouseParkourHeld = false;
  state.rightMousePointerId = null;
  state.parkourQueued = false;
  state.keyQHeld = false;
  state.virtualBlockHeld = false;
  state.blockQueued = false;
}
