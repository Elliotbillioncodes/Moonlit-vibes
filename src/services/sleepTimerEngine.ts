export type SleepTimerMode =
  | 'off'
  | 'duration'
  | 'end_of_track'
  | 'after_tracks'
  | 'timed_queue'
  | 'sleep_mood';

export type SleepTimerStatus = 'idle' | 'active' | 'fading' | 'completed';

export type RepeatAfterAction = 'stop' | 'continue_queue';

export interface SleepTimerState {
  mode: SleepTimerMode;
  status: SleepTimerStatus;
  startedAt: number | null;
  endsAt: number | null;
  totalDurationMs: number | null;
  tracksRemaining: number | null;
  repeatCount: number; // current play index (1-based) when active, 0 when off
  repeatTotal: number; // target plays (1-50), 0 when off
  repeatAfterAction: RepeatAfterAction;
  fadeOut: boolean;
  fadeOutDurationSec: number; // 10-20s
  finishCurrentSong: boolean;
  gentleVolume: boolean;
  originalVolume: number | null;
  pendingStopAfterTrack: boolean;
  completedReason: string | null;
}

export const INITIAL_SLEEP_TIMER_STATE: SleepTimerState = {
  mode: 'off',
  status: 'idle',
  startedAt: null,
  endsAt: null,
  totalDurationMs: null,
  tracksRemaining: null,
  repeatCount: 0,
  repeatTotal: 0,
  repeatAfterAction: 'stop',
  fadeOut: true,
  fadeOutDurationSec: 15,
  finishCurrentSong: false,
  gentleVolume: false,
  originalVolume: null,
  pendingStopAfterTrack: false,
  completedReason: null,
};

export interface TimerEvaluationResult {
  nextState: SleepTimerState;
  shouldPauseAndRestore: boolean;
  targetVolume: number | null;
}

export function clampRepeatTotal(count: number): number {
  if (!Number.isFinite(count)) return 1;
  return Math.max(1, Math.min(50, Math.round(count)));
}

export function clampFadeDurationSec(sec: number): number {
  if (!Number.isFinite(sec)) return 15;
  return Math.max(10, Math.min(20, Math.round(sec)));
}

export function formatRemainingCountdown(endsAt: number, now = Date.now()): string {
  const remainingMs = Math.max(0, endsAt - now);
  const totalSec = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startDurationSleepTimer(
  prev: SleepTimerState,
  params: {
    mode: 'duration' | 'timed_queue' | 'sleep_mood';
    durationMinutes: number;
    originalVolume: number;
    fadeOut?: boolean;
    fadeOutDurationSec?: number;
    finishCurrentSong?: boolean;
    gentleVolume?: boolean;
  },
  now = Date.now(),
): SleepTimerState {
  const safeMinutes = Math.max(1, Math.min(240, Math.round(params.durationMinutes)));
  const totalDurationMs = safeMinutes * 60 * 1000;
  return {
    ...prev,
    mode: params.mode,
    status: 'active',
    startedAt: now,
    endsAt: now + totalDurationMs,
    totalDurationMs,
    tracksRemaining: null,
    fadeOut: params.fadeOut ?? true,
    fadeOutDurationSec: clampFadeDurationSec(params.fadeOutDurationSec ?? 15),
    finishCurrentSong: params.finishCurrentSong ?? false,
    gentleVolume: params.gentleVolume ?? false,
    originalVolume: prev.originalVolume ?? params.originalVolume,
    pendingStopAfterTrack: false,
    completedReason: null,
  };
}

export function startTrackCountSleepTimer(
  prev: SleepTimerState,
  params: {
    mode: 'end_of_track' | 'after_tracks';
    trackCount: number;
    originalVolume: number;
    fadeOut?: boolean;
  },
): SleepTimerState {
  const safeTracks = params.mode === 'end_of_track' ? 1 : Math.max(1, Math.min(50, Math.round(params.trackCount)));
  return {
    ...prev,
    mode: params.mode,
    status: 'active',
    startedAt: Date.now(),
    endsAt: null,
    totalDurationMs: null,
    tracksRemaining: safeTracks,
    fadeOut: params.fadeOut ?? true,
    fadeOutDurationSec: clampFadeDurationSec(prev.fadeOutDurationSec || 15),
    finishCurrentSong: true,
    gentleVolume: false,
    originalVolume: prev.originalVolume ?? params.originalVolume,
    pendingStopAfterTrack: false,
    completedReason: null,
  };
}

export function addMinutesToSleepTimer(prev: SleepTimerState, minutes: number, now = Date.now()): SleepTimerState {
  if (prev.status === 'idle' || prev.status === 'completed') return prev;
  if (prev.endsAt === null) {
    if (prev.tracksRemaining !== null) {
      return {
        ...prev,
        tracksRemaining: Math.min(50, prev.tracksRemaining + 1),
      };
    }
    return prev;
  }
  const base = Math.max(now, prev.endsAt);
  const deltaMs = minutes * 60 * 1000;
  return {
    ...prev,
    status: 'active',
    endsAt: base + deltaMs,
    totalDurationMs: (prev.totalDurationMs ?? 0) + deltaMs,
    pendingStopAfterTrack: false,
  };
}

export function configureTrackRepeat(
  prev: SleepTimerState,
  totalPlays: number,
  afterAction: RepeatAfterAction,
): SleepTimerState {
  const safeTotal = clampRepeatTotal(totalPlays);
  return {
    ...prev,
    repeatCount: 1,
    repeatTotal: safeTotal,
    repeatAfterAction: afterAction,
  };
}

export function clearTrackRepeat(prev: SleepTimerState): SleepTimerState {
  return {
    ...prev,
    repeatCount: 0,
    repeatTotal: 0,
    repeatAfterAction: 'stop',
  };
}

export function evaluateSleepTimerTick(
  state: SleepTimerState,
  now = Date.now(),
): TimerEvaluationResult {
  if (state.status !== 'active' && state.status !== 'fading') {
    return { nextState: state, shouldPauseAndRestore: false, targetVolume: null };
  }

  if (state.endsAt === null) {
    return { nextState: state, shouldPauseAndRestore: false, targetVolume: null };
  }

  const baseVolume = state.originalVolume ?? 0.8;
  const remainingMs = state.endsAt - now;

  // Handle "Finish current song instead of cutting it off"
  if (remainingMs <= 0 && state.finishCurrentSong && !state.pendingStopAfterTrack) {
    return {
      nextState: {
        ...state,
        pendingStopAfterTrack: true,
        status: 'active',
      },
      shouldPauseAndRestore: false,
      targetVolume: null,
    };
  }

  if (remainingMs <= 0) {
    return {
      nextState: {
        ...INITIAL_SLEEP_TIMER_STATE,
        status: 'completed',
        completedReason:
          state.mode === 'timed_queue'
            ? 'Timed queue finished and paused playback.'
            : 'Sleep timer ended and restored your volume.',
      },
      shouldPauseAndRestore: true,
      targetVolume: baseVolume,
    };
  }

  const fadeMs = state.fadeOut ? state.fadeOutDurationSec * 1000 : 0;

  if (fadeMs > 0 && remainingMs <= fadeMs) {
    const progress = Math.max(0, Math.min(1, remainingMs / fadeMs));
    const gentleFloor = state.gentleVolume ? baseVolume * 0.35 : baseVolume;
    const fadedVolume = Number((gentleFloor * progress).toFixed(3));
    return {
      nextState: {
        ...state,
        status: 'fading',
      },
      shouldPauseAndRestore: false,
      targetVolume: fadedVolume,
    };
  }

  if (state.gentleVolume && state.startedAt && state.totalDurationMs && state.totalDurationMs > fadeMs) {
    const activeWindow = state.totalDurationMs - fadeMs;
    const elapsed = Math.max(0, now - state.startedAt);
    const ratio = Math.min(1, elapsed / activeWindow);
    // Gradually soften volume from 100% down to 35% of originalVolume across the timer
    const softened = Number((baseVolume * (1 - 0.65 * ratio)).toFixed(3));
    return {
      nextState: state,
      shouldPauseAndRestore: false,
      targetVolume: softened,
    };
  }

  return { nextState: state, shouldPauseAndRestore: false, targetVolume: null };
}

export interface TrackEndedEvaluation {
  nextState: SleepTimerState;
  action: 'replay_same' | 'advance_queue' | 'stop_playback';
  restoreVolume: number | null;
}

/**
 * Evaluates both "Play this song X times" AND Sleep Timer track/pending completion.
 * Whichever finishes first stops playback cleanly and restores original volume.
 */
export function evaluateTrackEnded(state: SleepTimerState): TrackEndedEvaluation {
  const baseVolume = state.originalVolume ?? null;

  // 1. If a duration timer expired with finishCurrentSong=true, stop immediately at track boundary
  if (state.pendingStopAfterTrack) {
    return {
      nextState: {
        ...INITIAL_SLEEP_TIMER_STATE,
        status: 'completed',
        completedReason: 'Finished final track and paused playback.',
      },
      action: 'stop_playback',
      restoreVolume: baseVolume,
    };
  }

  // 2. If timer is tracking remaining tracks ("End of current track" or "After N tracks")
  if (state.status === 'active' && state.tracksRemaining !== null) {
    const remaining = state.tracksRemaining - 1;
    if (remaining <= 0) {
      return {
        nextState: {
          ...INITIAL_SLEEP_TIMER_STATE,
          status: 'completed',
          completedReason: 'Sleep track limit reached.',
        },
        action: 'stop_playback',
        restoreVolume: baseVolume,
      };
    }
    return {
      nextState: {
        ...state,
        tracksRemaining: remaining,
      },
      action:
        state.repeatTotal > 0 && state.repeatCount < state.repeatTotal
          ? 'replay_same'
          : 'advance_queue',
      restoreVolume: null,
    };
  }

  // 3. Check "Play this song X times"
  if (state.repeatTotal > 0) {
    if (state.repeatCount < state.repeatTotal) {
      return {
        nextState: {
          ...state,
          repeatCount: state.repeatCount + 1,
        },
        action: 'replay_same',
        restoreVolume: null,
      };
    }

    // Final repeat completed
    const clearedRepeat: SleepTimerState = {
      ...state,
      repeatCount: 0,
      repeatTotal: 0,
    };

    if (state.repeatAfterAction === 'stop') {
      return {
        nextState: {
          ...INITIAL_SLEEP_TIMER_STATE,
          status: 'completed',
          completedReason: `Completed ${state.repeatTotal} track plays.`,
        },
        action: 'stop_playback',
        restoreVolume: baseVolume,
      };
    }

    return {
      nextState: clearedRepeat,
      action: 'advance_queue',
      restoreVolume: null,
    };
  }

  return {
    nextState: state,
    action: 'advance_queue',
    restoreVolume: null,
  };
}

export function reconcilePersistedSleepTimer(
  saved: SleepTimerState | null,
  now = Date.now(),
): SleepTimerState {
  if (!saved || saved.status === 'idle' || saved.status === 'completed') {
    return INITIAL_SLEEP_TIMER_STATE;
  }

  if (saved.endsAt !== null && saved.endsAt <= now) {
    return INITIAL_SLEEP_TIMER_STATE;
  }

  return saved;
}
