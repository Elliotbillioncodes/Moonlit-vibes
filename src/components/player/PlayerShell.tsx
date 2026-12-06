import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ChevronDown,
  HardDrive,
  Heart,
  ListMusic,
  Maximize2,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { formatDuration } from '@/src/components/ui/TrackRow';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';
import { toggleTrackLikeInFirestore } from '@/src/services/firebase/userService';
import {
  reconnectLocalTrackPermission,
  toggleLocalTrackLikeInDb,
} from '@/src/services/local-music/localMusicDb';
import { formatRemainingCountdown } from '@/src/services/sleepTimerEngine';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';

export function PlayerShell() {
  const { firebaseUser } = useAuth();
  const { trigger } = useHaptics();

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const isExpanded = usePlayerStore((s) => s.isExpanded);
  const isQueueOpen = usePlayerStore((s) => s.isQueueOpen);
  const isSleepSheetOpen = usePlayerStore((s) => s.isSleepSheetOpen);
  const playbackError = usePlayerStore((s) => s.playbackError);
  const needsReconnectTrackId = usePlayerStore((s) => s.needsReconnectTrackId);
  const sleepTimer = usePlayerStore((s) => s.sleepTimer);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const setExpanded = usePlayerStore((s) => s.setExpanded);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const setSleepSheetOpen = usePlayerStore((s) => s.setSleepSheetOpen);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const clearPlaybackError = usePlayerStore((s) => s.clearPlaybackError);
  const addSleepMinutes = usePlayerStore((s) => s.addSleepMinutes);
  const cancelSleepTimer = usePlayerStore((s) => s.cancelSleepTimer);

  const likedTrackIds = usePreferencesStore((s) => s.likedTrackIds);
  const localLikedTrackIds = usePreferencesStore((s) => s.localLikedTrackIds);
  const toggleLocalLike = usePreferencesStore((s) => s.toggleLocalLike);
  const toggleLocalDeviceLike = usePreferencesStore((s) => s.toggleLocalDeviceLike);

  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (sleepTimer.status !== 'active' && sleepTimer.status !== 'fading') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [sleepTimer.status]);

  const isLocal = Boolean(currentTrack?.isLocal || currentTrack?.trackType === 'local');
  const isLiked = currentTrack
    ? isLocal
      ? localLikedTrackIds.includes(currentTrack.id)
      : likedTrackIds.includes(currentTrack.id)
    : false;

  const isSleepActive = sleepTimer.status === 'active' || sleepTimer.status === 'fading';

  const sleepCountdownLabel = isSleepActive
    ? sleepTimer.endsAt
      ? `Sleep in ${formatRemainingCountdown(sleepTimer.endsAt, nowTick)}`
      : sleepTimer.mode === 'end_of_track'
        ? 'Sleep at track end'
        : `Sleep after ${sleepTimer.tracksRemaining ?? 1} track${(sleepTimer.tracksRemaining ?? 1) === 1 ? '' : 's'}`
    : null;

  const handleToggleLike = async () => {
    if (!currentTrack) return;
    const nextLiked = !isLiked;
    trigger(nextLiked ? 'like' : 'unlike');

    if (isLocal) {
      toggleLocalDeviceLike(currentTrack.id, nextLiked);
      await toggleLocalTrackLikeInDb(currentTrack.id, nextLiked);
      return;
    }

    if (!firebaseUser) return;
    toggleLocalLike(currentTrack.id, nextLiked);
    try {
      await toggleTrackLikeInFirestore(firebaseUser.uid, currentTrack, isLiked);
    } catch {
      toggleLocalLike(currentTrack.id, isLiked);
    }
  };

  const handleReconnectLinkedTrack = async () => {
    if (!needsReconnectTrackId || !currentTrack) return;
    trigger('selection');
    const granted = await reconnectLocalTrackPermission(needsReconnectTrackId);
    if (granted) {
      await playTrack(currentTrack, queue);
    }
  };

  const effectiveDuration = duration > 0 ? duration : currentTrack?.durationSec ?? 0;

  return (
    <>
      {/* Playback Notice / Phase 1 Streamless Feedback */}
      <AnimatePresence>
        {playbackError && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-[148px] md:bottom-[92px] right-4 left-4 md:left-auto md:max-w-md z-40 rounded-xl bg-[#201E38] border border-[#A78BFA]/40 px-4 py-3 shadow-xl flex items-start gap-3"
          >
            <AlertCircle className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
            <div className="flex-1 text-xs text-[#F4F1FA] leading-relaxed">
              <p>{playbackError}</p>
              {needsReconnectTrackId && (
                <button
                  type="button"
                  onClick={() => void handleReconnectLinkedTrack()}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A78BFA] text-[#090912] font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tap to reconnect
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={clearPlaybackError}
              aria-label="Dismiss playback notice"
              className="text-[#E9D5FF]/60 hover:text-[#F4F1FA] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Mini Player (stacked cleanly above bottom tab bar) */}
      <div className="md:hidden fixed bottom-[64px] left-0 right-0 z-30 px-2 pb-1">
        <div className="rounded-xl bg-[#171629]/95 backdrop-blur-md border border-white/10 px-3 py-2 flex items-center gap-3 shadow-lg">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setExpanded(true);
                }}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
              >
                <AlbumArtwork
                  artwork={currentTrack.artwork}
                  coverImageUrl={currentTrack.coverDataUrl}
                  title={currentTrack.title}
                  size="xs"
                  roundedClass="rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#F4F1FA] truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-[11px] text-[#E9D5FF]/65 truncate">
                    {sleepCountdownLabel ?? currentTrack.artistName}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setSleepSheetOpen(true);
                }}
                aria-label="Open Sleep Mode"
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg ${
                  isSleepActive ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/70'
                }`}
              >
                <Moon className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  trigger('playToggle');
                  void togglePlayPause();
                }}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#A78BFA] text-[#090912]"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
            </>
          ) : (
            <div className="flex items-center justify-between w-full py-1 px-1">
              <span className="text-xs text-[#E9D5FF]/65">Select a track or add local music</span>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setSleepSheetOpen(true);
                }}
                aria-label="Open Sleep Mode"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 text-xs text-[#E9D5FF]"
              >
                <Moon className="w-3.5 h-3.5 text-[#A78BFA]" />
                Sleep
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop / Tablet Persistent Bottom Player Bar */}
      <footer className="hidden md:flex fixed bottom-0 left-0 right-0 z-30 h-[84px] bg-[#171629]/95 backdrop-blur-md border-t border-white/10 px-5 items-center justify-between gap-6">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3 w-[280px] lg:w-[320px] min-w-0">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setExpanded(true);
                }}
                className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
              >
                <AlbumArtwork
                  artwork={currentTrack.artwork}
                  coverImageUrl={currentTrack.coverDataUrl}
                  title={currentTrack.title}
                  size="sm"
                  roundedClass="rounded-lg"
                />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-semibold text-[#F4F1FA] truncate">
                    {currentTrack.title}
                  </p>
                  {isLocal && (
                    <HardDrive className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" aria-label="On this device" />
                  )}
                </div>
                <p className="text-xs text-[#E9D5FF]/65 truncate">
                  {currentTrack.artistName}
                  {sleepTimer.repeatTotal > 0
                    ? ` · Play ${sleepTimer.repeatCount} of ${sleepTimer.repeatTotal}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleLike()}
                aria-label={isLiked ? 'Unlike track' : 'Like track'}
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg transition-colors ${
                  isLiked ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/55 hover:text-[#F4F1FA]'
                }`}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
              </button>
            </>
          ) : (
            <div className="text-xs text-[#E9D5FF]/55">
              Ready to listen · Pick a track or local audio file
            </div>
          )}
        </div>

        {/* Center: Playback Controls & Scrubber */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                toggleShuffle();
              }}
              aria-label="Toggle shuffle"
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors ${
                shuffle ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60 hover:text-[#F4F1FA]'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('tap');
                void playPrevious();
              }}
              aria-label="Previous track"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#E9D5FF]/80 hover:text-[#F4F1FA]"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                trigger('playToggle');
                void togglePlayPause();
              }}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full bg-[#A78BFA] text-[#090912] flex items-center justify-center hover:bg-[#E9D5FF] disabled:opacity-40 transition-colors"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </motion.button>

            <button
              type="button"
              onClick={() => {
                trigger('tap');
                void playNext();
              }}
              aria-label="Next track"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#E9D5FF]/80 hover:text-[#F4F1FA]"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                cycleRepeat();
              }}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors ${
                repeatMode !== 'off' ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60 hover:text-[#F4F1FA]'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-[#E9D5FF]/55">
            <span className="w-10 text-right">{formatDuration(currentTime)}</span>
            <input
              type="range"
              aria-label="Seek track position"
              min={0}
              max={effectiveDuration || 100}
              value={Math.min(currentTime, effectiveDuration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              disabled={!currentTrack}
              className="flex-1 h-1 accent-[#A78BFA] cursor-pointer"
            />
            <span className="w-10">{formatDuration(effectiveDuration)}</span>
          </div>
        </div>

        {/* Right: Sleep Timer, Queue, Volume & Expand */}
        <div className="flex items-center justify-end gap-2 w-[280px] lg:w-[320px]">
          {sleepCountdownLabel && (
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#201E38] border border-[#A78BFA]/30 text-[11px] font-mono tabular-nums text-[#E9D5FF]">
              <button
                type="button"
                onClick={() => setSleepSheetOpen(true)}
                className="hover:text-[#A78BFA]"
              >
                {sleepCountdownLabel}
              </button>
              {sleepTimer.endsAt && (
                <button
                  type="button"
                  onClick={() => addSleepMinutes(5)}
                  title="Add 5 minutes"
                  className="text-[#A78BFA] hover:text-[#F4F1FA]"
                >
                  +5m
                </button>
              )}
              <button
                type="button"
                onClick={cancelSleepTimer}
                aria-label="Cancel sleep timer"
                className="text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setSleepSheetOpen(true);
            }}
            title="Sleep Mode & Listening Timer"
            aria-label="Open Sleep Mode"
            className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg transition-colors ${
              isSleepActive
                ? 'bg-[#A78BFA]/20 text-[#A78BFA]'
                : 'text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5'
            }`}
          >
            <Moon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setQueueOpen(!isQueueOpen);
            }}
            aria-label="Toggle queue"
            className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg transition-colors ${
              isQueueOpen
                ? 'bg-[#A78BFA]/20 text-[#A78BFA]'
                : 'text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[#E9D5FF]/65 hover:text-[#F4F1FA]"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-20 h-1 accent-[#A78BFA] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setExpanded(true);
            }}
            aria-label="Expand player"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* Queue Drawer */}
      <AnimatePresence>
        {isQueueOpen && (
          <motion.aside
            initial={{ x: 320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 320, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="fixed top-0 right-0 bottom-0 md:bottom-[84px] w-full sm:w-88 z-40 bg-[#171629] border-l border-white/10 p-5 flex flex-col"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-semibold">Up Next Queue</h3>
              <div className="flex items-center gap-2">
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={clearQueue}
                    className="text-xs text-[#E9D5FF]/60 hover:text-[#F4F1FA] px-2 py-1"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQueueOpen(false)}
                  aria-label="Close queue"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#E9D5FF]/70 hover:text-[#F4F1FA]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {queue.length === 0 ? (
                <p className="text-xs text-[#E9D5FF]/60 text-center py-10">
                  Your playback queue is empty.
                </p>
              ) : (
                queue.map((item, idx) => {
                  const active = currentTrack?.id === item.id;
                  return (
                    <button
                      key={`${item.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        trigger('playToggle');
                        void playTrack(item, queue);
                      }}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-colors ${
                        active
                          ? 'bg-[#201E38] border border-[#A78BFA]/35'
                          : 'hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <AlbumArtwork
                        artwork={item.artwork}
                        coverImageUrl={item.coverDataUrl}
                        title={item.title}
                        size="xs"
                        roundedClass="rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-medium truncate ${active ? 'text-[#A78BFA]' : 'text-[#F4F1FA]'}`}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#E9D5FF]/60 truncate">{item.artistName}</p>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#E9D5FF]/50">
                        {formatDuration(item.durationSec)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Expanded Fullscreen Player View */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            className="fixed inset-0 z-50 bg-gradient-to-b from-[#171629] via-[#090912] to-[#090912] flex flex-col p-5 sm:p-8 overflow-y-auto"
          >
            <div className="flex items-center justify-between max-w-3xl w-full mx-auto">
              <button
                type="button"
                onClick={() => {
                  trigger('tap');
                  setExpanded(false);
                }}
                aria-label="Collapse player"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/5 text-[#F4F1FA]"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <span className="text-xs font-medium text-[#E9D5FF]/70">
                {currentTrack?.isLocal ? 'Playing from this device' : 'Now Playing'}
              </span>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setSleepSheetOpen(true);
                }}
                aria-label="Open Sleep Mode"
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl ${
                  isSleepActive ? 'bg-[#A78BFA]/20 text-[#A78BFA]' : 'bg-white/5 text-[#F4F1FA]'
                }`}
              >
                <Moon className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center max-w-xl w-full mx-auto py-8 space-y-6">
              {currentTrack ? (
                <>
                  <AlbumArtwork
                    artwork={currentTrack.artwork}
                    coverImageUrl={currentTrack.coverDataUrl}
                    title={currentTrack.title}
                    size="xl"
                    roundedClass="rounded-2xl shadow-2xl"
                  />

                  <div className="w-full flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-2xl font-semibold text-[#F4F1FA] truncate">
                        {currentTrack.title}
                      </h2>
                      <p className="text-sm text-[#E9D5FF]/75 truncate mt-0.5">
                        {currentTrack.artistName} · {currentTrack.albumTitle}
                      </p>
                      <p className="text-xs text-[#E9D5FF]/50 mt-1">{currentTrack.attribution}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleLike()}
                      aria-label={isLiked ? 'Unlike track' : 'Like track'}
                      className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl ${
                        isLiked ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60 hover:text-[#F4F1FA]'
                      }`}
                    >
                      <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Active Sleep / Repeat Status Strip */}
                  {(sleepCountdownLabel || sleepTimer.repeatTotal > 0) && (
                    <div className="w-full rounded-xl bg-[#171629] border border-[#A78BFA]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-mono tabular-nums text-[#E9D5FF]">
                        {sleepCountdownLabel && <span>{sleepCountdownLabel}</span>}
                        {sleepCountdownLabel && sleepTimer.repeatTotal > 0 && <span> · </span>}
                        {sleepTimer.repeatTotal > 0 && (
                          <span>
                            Play {sleepTimer.repeatCount} of {sleepTimer.repeatTotal}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {sleepTimer.endsAt && (
                          <button
                            type="button"
                            onClick={() => addSleepMinutes(5)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#A78BFA]/20 text-[#E9D5FF]"
                          >
                            <Plus className="w-3 h-3" />5 min
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSleepSheetOpen(true)}
                          className="text-[#A78BFA] hover:underline"
                        >
                          Change
                        </button>
                        {isSleepActive && (
                          <button
                            type="button"
                            onClick={cancelSleepTimer}
                            className="text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Scrubber */}
                  <div className="w-full space-y-2">
                    <input
                      type="range"
                      aria-label="Seek track position"
                      min={0}
                      max={effectiveDuration || 100}
                      value={Math.min(currentTime, effectiveDuration || 100)}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      className="w-full h-1.5 accent-[#A78BFA] cursor-pointer"
                    />
                    <div className="flex justify-between text-xs font-mono tabular-nums text-[#E9D5FF]/60">
                      <span>{formatDuration(currentTime)}</span>
                      <span>{formatDuration(effectiveDuration)}</span>
                    </div>
                  </div>

                  {/* Primary Transport Controls */}
                  <div className="w-full flex items-center justify-between">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      aria-label="Shuffle"
                      className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl ${
                        shuffle ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60'
                      }`}
                    >
                      <Shuffle className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        trigger('tap');
                        void playPrevious();
                      }}
                      aria-label="Previous"
                      className="min-w-[48px] min-h-[48px] flex items-center justify-center text-[#F4F1FA]"
                    >
                      <SkipBack className="w-6 h-6 fill-current" />
                    </button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        trigger('playToggle');
                        void togglePlayPause();
                      }}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="w-16 h-16 rounded-full bg-[#A78BFA] text-[#090912] flex items-center justify-center shadow-lg shadow-[#A78BFA]/20"
                    >
                      {isPlaying ? (
                        <Pause className="w-7 h-7 fill-current" />
                      ) : (
                        <Play className="w-7 h-7 fill-current ml-0.5" />
                      )}
                    </motion.button>

                    <button
                      type="button"
                      onClick={() => {
                        trigger('tap');
                        void playNext();
                      }}
                      aria-label="Next"
                      className="min-w-[48px] min-h-[48px] flex items-center justify-center text-[#F4F1FA]"
                    >
                      <SkipForward className="w-6 h-6 fill-current" />
                    </button>

                    <button
                      type="button"
                      onClick={cycleRepeat}
                      aria-label="Repeat"
                      className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl ${
                        repeatMode !== 'off' ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60'
                      }`}
                    >
                      {repeatMode === 'one' ? (
                        <Repeat1 className="w-5 h-5" />
                      ) : (
                        <Repeat className="w-5 h-5" />
                      )}
                    </button>
                  </div>

                  {/* Quick Actions Row */}
                  <div className="w-full flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setSleepSheetOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E9D5FF] min-h-[44px]"
                    >
                      <Moon className="w-4 h-4 text-[#A78BFA]" />
                      Play X times / Sleep
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExpanded(false);
                        setQueueOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E9D5FF] min-h-[44px]"
                    >
                      <ListMusic className="w-4 h-4 text-[#A78BFA]" />
                      Queue ({queue.length})
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-[#E9D5FF]/60">No track currently loaded.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <SleepModeSheet
        open={isSleepSheetOpen}
        onClose={() => setSleepSheetOpen(false)}
      />
    </>
  );
}
