export type HapticPattern =
  | 'tap'
  | 'selection'
  | 'playToggle'
  | 'like'
  | 'unlike'
  | 'albumOpen'
  | 'success'
  | 'error';

const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  selection: 12,
  playToggle: [12, 24, 16],
  like: [14, 28, 22],
  unlike: 10,
  albumOpen: [10, 18, 14],
  success: [15, 30, 25],
  error: [28, 40, 28],
};

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function triggerHaptic(pattern: HapticPattern = 'tap', enabled = true): boolean {
  if (!enabled || prefersReducedMotion() || !isHapticsSupported()) {
    return false;
  }

  try {
    return navigator.vibrate(HAPTIC_PATTERNS[pattern]);
  } catch {
    return false;
  }
}
