import { create } from 'zustand';
import { resolveLocalPlaybackObjectUrl } from '@/src/services/local-music/localMusicDb';
import { activeMusicProvider } from '@/src/services/music-providers';
import {
  addMinutesToSleepTimer,
  clearTrackRepeat,
  configureTrackRepeat,
  evaluateSleepTimerTick,
  evaluateTrackEnded,
  INITIAL_SLEEP_TIMER_STATE,
  reconcilePersistedSleepTimer,
  startDurationSleepTimer,
  startTrackCountSleepTimer,
  type RepeatAfterAction,
  type SleepTimerState,
} from '@/src/services/sleepTimerEngine';
import type { Track } from '@/src/types/music';

export type RepeatMode = 'off' | 'all' | 'one';

const SLEEP_TIMER_STORAGE_KEY = 'moonlit_vibes_sleep_timer_v1';

function loadPersistedSleepTimer(): SleepTimerState {
  if (typeof window === 'undefined') return INITIAL_SLEEP_TIMER_STATE;
  try {
    const raw = window.localStorage.getItem(SLEEP_TIMER_STORAGE_KEY);
    if (!raw) return INITIAL_SLEEP_TIMER_STATE;
    const parsed = JSON.parse(raw) as SleepTimerState;
    const reconciled = reconcilePersistedSleepTimer(parsed, Date.now());
    if (reconciled.status === 'idle') {
      window.localStorage.removeItem(SLEEP_TIMER_STORAGE_KEY);
    }
    return reconciled;
  } catch {
    return INITIAL_SLEEP_TIMER_STATE;
  }
}

function persistSleepTimer(state: SleepTimerState): void {
  if (typeof window === 'undefined') return;
  try {
    if (state.status === 'idle' || state.status === 'completed') {
      window.localStorage.removeItem(SLEEP_TIMER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SLEEP_TIMER_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface PlayerState {
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isExpanded: boolean;
  isQueueOpen: boolean;
  isSleepSheetOpen: boolean;
  playbackError: string | null;
  needsReconnectTrackId: string | null;
  sleepTimer: SleepTimerState;

  playTrack: (track: Track, nextQueue?: Track[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  playNext: () => Promise<void>;
  playPrevious: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setExpanded: (expanded: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  setSleepSheetOpen: (open: boolean) => void;
  addToQueue: (track: Track) => void;
  clearQueue: () => void;
  clearPlaybackError: () => void;

  // Sleep & Listening Timer actions
  startDurationTimer: (params: {
    mode: 'duration' | 'timed_queue' | 'sleep_mood';
    durationMinutes: number;
    fadeOut?: boolean;
    fadeOutDurationSec?: number;
    finishCurrentSong?: boolean;
    gentleVolume?: boolean;
  }) => void;
  startTrackTimer: (params: {
    mode: 'end_of_track' | 'after_tracks';
    trackCount: number;
    fadeOut?: boolean;
  }) => void;
  addSleepMinutes: (minutes: number) => void;
  cancelSleepTimer: () => void;
  dismissSleepCompleted: () => void;
  setTrackRepeatTarget: (totalPlays: number, afterAction: RepeatAfterAction) => void;
  clearTrackRepeatTarget: () => void;
  checkSleepTimerNow: () => void;
}

const audioElement: HTMLAudioElement | null =
  typeof window !== 'undefined' ? new Audio() : null;

let activeObjectUrl: string | null = null;

function revokeActiveObjectUrl() {
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

if (audioElement) {
  audioElement.preload = 'metadata';
  audioElement.volume = 0.8;
}

function updateMediaSessionMetadata(track: Track | null) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !track) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artistName,
      album: track.albumTitle,
    });
  } catch {
    // Ignore unsupported MediaMetadata environments
  }
}

export const usePlayerStore = create<PlayerState>((set, get) => {
  const initialSleep = loadPersistedSleepTimer();

  const applyVolumeToAudio = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    if (audioElement) {
      audioElement.volume = clamped;
      audioElement.muted = clamped === 0;
    }
    set({ volume: clamped, isMuted: clamped === 0 });
  };

  const restoreVolumeIfNeeded = (restoreTo: number | null) => {
    if (restoreTo !== null && Number.isFinite(restoreTo)) {
      const safeVol = restoreTo > 0.05 ? restoreTo : 0.8;
      applyVolumeToAudio(safeVol);
    }
  };

  const evaluateTimer = () => {
    const state = get();
    const { nextState, shouldPauseAndRestore, targetVolume } = evaluateSleepTimerTick(
      state.sleepTimer,
      Date.now(),
    );

    if (shouldPauseAndRestore) {
      if (audioElement) {
        audioElement.pause();
      }
      restoreVolumeIfNeeded(targetVolume ?? state.sleepTimer.originalVolume);
      persistSleepTimer(nextState);
      set({ isPlaying: false, sleepTimer: nextState });
      return;
    }

    if (targetVolume !== null && state.isPlaying) {
      applyVolumeToAudio(targetVolume);
    }

    if (nextState !== state.sleepTimer) {
      persistSleepTimer(nextState);
      set({ sleepTimer: nextState });
    }
  };

  if (typeof window !== 'undefined') {
    window.setInterval(() => {
      const { sleepTimer } = get();
      if (sleepTimer.status === 'active' || sleepTimer.status === 'fading') {
        evaluateTimer();
      }
    }, 1000);
  }

  if (audioElement) {
    audioElement.ontimeupdate = () => {
      set({ currentTime: audioElement.currentTime });
      evaluateTimer();
    };

    audioElement.onloadedmetadata = () => {
      if (Number.isFinite(audioElement.duration)) {
        set({ duration: audioElement.duration });
      }
    };

    audioElement.onended = () => {
      const current = get();
      const ended = evaluateTrackEnded(current.sleepTimer);
      persistSleepTimer(ended.nextState);
      set({ sleepTimer: ended.nextState });

      if (ended.action === 'stop_playback') {
        if (audioElement) {
          audioElement.pause();
        }
        restoreVolumeIfNeeded(ended.restoreVolume);
        set({ isPlaying: false });
        return;
      }

      if (ended.action === 'replay_same' || current.repeatMode === 'one') {
        audioElement.currentTime = 0;
        void audioElement.play().catch(() => {
          set({ isPlaying: false });
        });
        return;
      }

      void current.playNext();
    };

    audioElement.onerror = () => {
      const { sleepTimer } = get();
      restoreVolumeIfNeeded(sleepTimer.originalVolume);
      set({
        isPlaying: false,
        isLoadingAudio: false,
        playbackError: 'Audio stream could not be loaded by the browser.',
      });
    };
  }

  // Register Media Session handlers for lock-screen controls
  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void get().togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        void get().togglePlayPause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        void get().playPrevious();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        void get().playNext();
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          get().seekTo(details.seekTime);
        }
      });
    } catch {
      // Some browsers restrict specific MediaSession actions
    }
  }

  return {
    currentTrack: null,
    queue: [],
    queueIndex: -1,
    isPlaying: false,
    isLoadingAudio: false,
    currentTime: 0,
    duration: 0,
    volume: 0.8,
    isMuted: false,
    shuffle: false,
    repeatMode: 'off',
    isExpanded: false,
    isQueueOpen: false,
    isSleepSheetOpen: false,
    playbackError: null,
    needsReconnectTrackId: null,
    sleepTimer: initialSleep,

    playTrack: async (track, nextQueue) => {
      const queue = nextQueue && nextQueue.length > 0 ? nextQueue : [track];
      const idx = Math.max(
        0,
        queue.findIndex((item) => item.id === track.id),
      );

      revokeActiveObjectUrl();
      updateMediaSessionMetadata(track);

      set({
        currentTrack: track,
        queue,
        queueIndex: idx,
        currentTime: 0,
        duration: track.durationSec,
        isLoadingAudio: true,
        playbackError: null,
        needsReconnectTrackId: null,
      });

      try {
        let playableUrl: string | null = null;
        let failReason: string | undefined;
        let needsPermission = false;

        if (track.isLocal || track.trackType === 'local') {
          const localRes = await resolveLocalPlaybackObjectUrl(track.id);
          if (localRes.ok && localRes.objectUrl) {
            activeObjectUrl = localRes.objectUrl;
            playableUrl = localRes.objectUrl;
          } else {
            needsPermission = Boolean(localRes.needsPermission);
            failReason = localRes.reason;
          }
        } else {
          const source = await activeMusicProvider.getPlaybackUrl(track.id);
          if (source.playable && source.url) {
            playableUrl = source.url;
          } else {
            failReason = source.reason;
          }
        }

        if (!playableUrl) {
          if (audioElement) {
            audioElement.pause();
            audioElement.removeAttribute('src');
            audioElement.load();
          }
          set({
            isPlaying: false,
            isLoadingAudio: false,
            needsReconnectTrackId: needsPermission ? track.id : null,
            playbackError:
              failReason ||
              'No playable audio source is configured for this track in Phase 1.',
          });
          return;
        }

        if (audioElement) {
          audioElement.src = playableUrl;
          await audioElement.play();
          set({
            isPlaying: true,
            isLoadingAudio: false,
            playbackError: null,
            needsReconnectTrackId: null,
          });
        }
      } catch (err) {
        set({
          isPlaying: false,
          isLoadingAudio: false,
          playbackError:
            err instanceof Error ? err.message : 'Unable to start audio playback.',
        });
      }
    },

    togglePlayPause: async () => {
      const { currentTrack, isPlaying, sleepTimer } = get();
      if (!currentTrack) return;

      if (isPlaying && audioElement) {
        audioElement.pause();
        // If user pauses manually during fade, restore volume cleanly
        if (sleepTimer.status === 'fading' && sleepTimer.originalVolume !== null) {
          restoreVolumeIfNeeded(sleepTimer.originalVolume);
        }
        set({ isPlaying: false });
        return;
      }

      if (audioElement && audioElement.src) {
        try {
          await audioElement.play();
          set({ isPlaying: true, playbackError: null });
          return;
        } catch (err) {
          set({
            isPlaying: false,
            playbackError:
              err instanceof Error ? err.message : 'Playback could not resume.',
          });
          return;
        }
      }

      await get().playTrack(currentTrack, get().queue);
    },

    playNext: async () => {
      const { queue, queueIndex, shuffle, repeatMode, sleepTimer } = get();
      if (queue.length === 0) return;

      // Track skip counts toward "after_tracks" / "pendingStopAfterTrack"
      if (sleepTimer.status === 'active' || sleepTimer.status === 'fading') {
        const ended = evaluateTrackEnded(sleepTimer);
        persistSleepTimer(ended.nextState);
        set({ sleepTimer: ended.nextState });
        if (ended.action === 'stop_playback') {
          if (audioElement) audioElement.pause();
          restoreVolumeIfNeeded(ended.restoreVolume);
          set({ isPlaying: false });
          return;
        }
      }

      let nextIndex = queueIndex + 1;
      const effectiveRepeatAll =
        repeatMode === 'all' || sleepTimer.mode === 'timed_queue' || sleepTimer.mode === 'sleep_mood';

      if (shuffle && queue.length > 1) {
        const candidates = queue.map((_, i) => i).filter((i) => i !== queueIndex);
        nextIndex = candidates[Math.floor(Math.random() * candidates.length)];
      } else if (nextIndex >= queue.length) {
        if (effectiveRepeatAll) {
          nextIndex = 0;
        } else {
          set({ isPlaying: false });
          return;
        }
      }

      const nextTrack = queue[nextIndex];
      if (nextTrack) {
        await get().playTrack(nextTrack, queue);
      }
    },

    playPrevious: async () => {
      const { queue, queueIndex, currentTime } = get();
      if (queue.length === 0) return;

      if (currentTime > 3 && audioElement && audioElement.src) {
        audioElement.currentTime = 0;
        set({ currentTime: 0 });
        return;
      }

      const prevIndex = queueIndex > 0 ? queueIndex - 1 : queue.length - 1;
      const prevTrack = queue[prevIndex];
      if (prevTrack) {
        await get().playTrack(prevTrack, queue);
      }
    },

    seekTo: (seconds) => {
      const { duration } = get();
      const clamped = Math.max(0, Math.min(seconds, duration || 0));
      if (audioElement && audioElement.src) {
        audioElement.currentTime = clamped;
      }
      set({ currentTime: clamped });
    },

    setVolume: (volume) => {
      applyVolumeToAudio(volume);
      const { sleepTimer } = get();
      if (sleepTimer.status === 'active') {
        const updated = { ...sleepTimer, originalVolume: Math.max(0, Math.min(1, volume)) };
        persistSleepTimer(updated);
        set({ sleepTimer: updated });
      }
    },

    toggleMute: () => {
      const { isMuted, volume } = get();
      const nextMuted = !isMuted;
      if (audioElement) {
        audioElement.muted = nextMuted;
        if (!nextMuted && volume === 0) {
          audioElement.volume = 0.7;
        }
      }
      set({
        isMuted: nextMuted,
        volume: !nextMuted && volume === 0 ? 0.7 : volume,
      });
    },

    toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),

    cycleRepeat: () =>
      set((state) => ({
        repeatMode:
          state.repeatMode === 'off'
            ? 'all'
            : state.repeatMode === 'all'
              ? 'one'
              : 'off',
      })),

    setExpanded: (expanded) => set({ isExpanded: expanded }),
    setQueueOpen: (open) => set({ isQueueOpen: open }),
    setSleepSheetOpen: (open) => set({ isSleepSheetOpen: open }),

    addToQueue: (track) =>
      set((state) => {
        const exists = state.queue.some((t) => t.id === track.id);
        if (exists) return state;
        const nextQueue = [...state.queue, track];
        return {
          queue: nextQueue,
          currentTrack: state.currentTrack ?? track,
          queueIndex: state.currentTrack ? state.queueIndex : 0,
        };
      }),

    clearQueue: () => {
      const { sleepTimer } = get();
      revokeActiveObjectUrl();
      if (audioElement) {
        audioElement.pause();
        audioElement.removeAttribute('src');
        audioElement.load();
      }
      restoreVolumeIfNeeded(sleepTimer.originalVolume);
      persistSleepTimer(INITIAL_SLEEP_TIMER_STATE);
      set({
        queue: [],
        queueIndex: -1,
        currentTrack: null,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        playbackError: null,
        needsReconnectTrackId: null,
        sleepTimer: INITIAL_SLEEP_TIMER_STATE,
      });
    },

    clearPlaybackError: () => set({ playbackError: null }),

    startDurationTimer: (params) => {
      const { sleepTimer, volume } = get();
      const next = startDurationSleepTimer(sleepTimer, {
        ...params,
        originalVolume: volume > 0.05 ? volume : 0.8,
      });
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    startTrackTimer: (params) => {
      const { sleepTimer, volume } = get();
      const next = startTrackCountSleepTimer(sleepTimer, {
        ...params,
        originalVolume: volume > 0.05 ? volume : 0.8,
      });
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    addSleepMinutes: (minutes) => {
      const { sleepTimer } = get();
      const next = addMinutesToSleepTimer(sleepTimer, minutes);
      restoreVolumeIfNeeded(sleepTimer.originalVolume);
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    cancelSleepTimer: () => {
      const { sleepTimer } = get();
      restoreVolumeIfNeeded(sleepTimer.originalVolume);
      const next: SleepTimerState = {
        ...INITIAL_SLEEP_TIMER_STATE,
        repeatCount: sleepTimer.repeatCount,
        repeatTotal: sleepTimer.repeatTotal,
        repeatAfterAction: sleepTimer.repeatAfterAction,
      };
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    dismissSleepCompleted: () => {
      const next = { ...INITIAL_SLEEP_TIMER_STATE };
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    setTrackRepeatTarget: (totalPlays, afterAction) => {
      const { sleepTimer } = get();
      const next = configureTrackRepeat(sleepTimer, totalPlays, afterAction);
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    clearTrackRepeatTarget: () => {
      const { sleepTimer } = get();
      const next = clearTrackRepeat(sleepTimer);
      persistSleepTimer(next);
      set({ sleepTimer: next });
    },

    checkSleepTimerNow: evaluateTimer,
  };
});
