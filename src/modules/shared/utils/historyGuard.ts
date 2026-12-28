const FLOOR_STORAGE_KEY = 'app_history_floor_idx';

interface HistoryGuardState {
  idx?: number;
  key?: string;
  usr?: unknown;
  __appGuard?: boolean;
  [key: string]: unknown;
}

let floorIdxMemory: number | null = null;
let currentPathnameMemory: string | null = null;
let previousPathnameMemory: string | null = null;
let bouncingForward = false;
let bounceResetTimer: number | null = null;

function readStoredFloorIdx(): number | null {
  try {
    const raw = window.sessionStorage.getItem(FLOOR_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeFloorIdx(nextFloor: number): void {
  floorIdxMemory = nextFloor;
  try {
    window.sessionStorage.setItem(FLOOR_STORAGE_KEY, String(nextFloor));
  } catch {
    // Ignore storage errors (private browsing / restricted contexts)
  }
}

function readState(): HistoryGuardState {
  const state = window.history.state;
  return state && typeof state === 'object' ? (state as HistoryGuardState) : {};
}

export function getCurrentHistoryIdx(): number {
  const state = readState();
  return typeof state.idx === 'number' && Number.isInteger(state.idx) ? state.idx : 0;
}

export function getHistoryFloorIdx(): number {
  if (floorIdxMemory !== null) return floorIdxMemory;
  const stored = readStoredFloorIdx();
  if (stored !== null) {
    floorIdxMemory = stored;
    return stored;
  }
  return 0;
}

export function canSafelyGoBack(): boolean {
  return getCurrentHistoryIdx() > getHistoryFloorIdx();
}

export function getPreviousPathname(forCurrentPathname?: string): string | null {
  if (
    forCurrentPathname !== undefined &&
    currentPathnameMemory !== null &&
    currentPathnameMemory !== forCurrentPathname
  ) {
    return currentPathnameMemory;
  }
  return previousPathnameMemory;
}

export function recordLocationVisit(pathname: string): void {
  if (currentPathnameMemory === null) {
    currentPathnameMemory = pathname;
    return;
  }
  if (currentPathnameMemory !== pathname) {
    previousPathnameMemory = currentPathnameMemory;
    currentPathnameMemory = pathname;
  }
}

/**
 * Ensures there is a guarded sentinel history entry directly behind the app's
 * floor entry. Idempotent under React StrictMode double-mounts and page reloads.
 */
export function armHistoryGuard(): void {
  const currentState = readState();
  const currentIdx = getCurrentHistoryIdx();
  const storedFloor = readStoredFloorIdx();

  // If the user landed directly on a tagged sentinel entry, push one active entry ahead.
  if (currentState.__appGuard === true) {
    const activeState: HistoryGuardState = { ...currentState, idx: currentIdx + 1 };
    delete activeState.__appGuard;
    window.history.pushState(activeState, '', window.location.href);
    writeFloorIdx(currentIdx + 1);
    return;
  }

  // Already armed in this tab with a valid floor at or below current entry.
  if (storedFloor !== null && storedFloor >= 1 && storedFloor <= currentIdx) {
    floorIdxMemory = storedFloor;
    return;
  }

  // Tag the current entry as the unreachable sentinel and push the real active floor entry.
  const sentinelState: HistoryGuardState = {
    ...currentState,
    idx: currentIdx,
    __appGuard: true,
  };
  window.history.replaceState(sentinelState, '');

  const activeFloorIdx = currentIdx + 1;
  const activeState: HistoryGuardState = {
    ...currentState,
    idx: activeFloorIdx,
  };
  delete activeState.__appGuard;
  window.history.pushState(activeState, '', window.location.href);
  writeFloorIdx(activeFloorIdx);
}

/**
 * Advances the floor to the current history entry (call immediately after pushing
 * a new route on logout, 401 session expiry, or org switch).
 */
export function lockHistoryFloorAtCurrent(): void {
  const currentIdx = getCurrentHistoryIdx();
  writeFloorIdx(currentIdx);
  previousPathnameMemory = null;
}

/**
 * Installs a capture-phase popstate listener before React Router's handler so
 * attempts to step onto or before the sentinel bounce silently forward without
 * triggering route flicker or exiting the app.
 */
export function attachPopstateGuard(): () => void {
  const clearBounceTimer = () => {
    if (bounceResetTimer !== null) {
      window.clearTimeout(bounceResetTimer);
      bounceResetTimer = null;
    }
  };

  const handlePopState = (event: PopStateEvent) => {
    if (bouncingForward) {
      bouncingForward = false;
      clearBounceTimer();
      event.stopImmediatePropagation();
      return;
    }

    const nextState =
      event.state && typeof event.state === 'object'
        ? (event.state as HistoryGuardState)
        : null;
    const nextIdx =
      nextState && typeof nextState.idx === 'number' && Number.isInteger(nextState.idx)
        ? nextState.idx
        : null;
    const floorIdx = getHistoryFloorIdx();

    const hitsSentinel = nextState?.__appGuard === true;
    const belowFloor = nextIdx === null || nextIdx < floorIdx;

    if (hitsSentinel || belowFloor) {
      event.stopImmediatePropagation();
      bouncingForward = true;
      clearBounceTimer();
      bounceResetTimer = window.setTimeout(() => {
        bouncingForward = false;
        bounceResetTimer = null;
      }, 250);
      window.history.forward();
    }
  };

  window.addEventListener('popstate', handlePopState, true);
  return () => {
    clearBounceTimer();
    bouncingForward = false;
    window.removeEventListener('popstate', handlePopState, true);
  };
}
