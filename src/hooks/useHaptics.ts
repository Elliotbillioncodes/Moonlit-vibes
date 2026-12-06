import { useCallback } from 'react';
import { isHapticsSupported, triggerHaptic, type HapticPattern } from '@/src/services/haptics';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';

export function useHaptics() {
  const hapticsEnabled = usePreferencesStore((state) => state.hapticsEnabled);
  const supported = isHapticsSupported();

  const trigger = useCallback(
    (pattern: HapticPattern = 'tap') => {
      return triggerHaptic(pattern, hapticsEnabled);
    },
    [hapticsEnabled],
  );

  return {
    hapticsEnabled,
    supported,
    trigger,
  };
}
