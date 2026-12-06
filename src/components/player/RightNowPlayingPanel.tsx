import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  HardDrive,
  Heart,
  ListMusic,
  Moon,
  MoreVertical,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { formatDuration } from '@/src/components/ui/TrackRow';
import { useAuth } from '@/src/contexts/AuthContext';
import { DEV_TRACKS } from '@/src/dev-fixtures/catalogue';
import { useHaptics } from '@/src/hooks/useHaptics';
import { toggleTrackLikeInFirestore } from '@/src/services/firebase/userService';
import { toggleLocalTrackLikeInDb } from '@/src/services/local-music/localMusicDb';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';
import type { Track } from '@/src/types/music';

export function RightNowPlayingPanel() {
  const { firebaseUser } = useAuth();
  const { trigger } = useHaptics();

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const isMuted = usePlayerStore((s) => s.isMuted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeatMode = usePlayerStore((s) => s.repeatMode);
  const sleepTimer = usePlayerStore((s) => s.sleepTimer);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const playNext = usePlayerStore((s) => s.playNext);
  const playPrevious = usePlayerStore((s) => s.playPrevious);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const clearQueue = usePlayerStore((s) => s.clearQueue);
  const setSleepSheetOpen = usePlayerStore((s) => s.setSleepSheetOpen);

  const likedTrackIds = usePreferencesStore((s) => s.likedTrackIds);
  const localLikedTrackIds = usePreferencesStore((s) => s.localLikedTrackIds);
  const toggleLocalLike = usePreferencesStore((s) => s.toggleLocalLike);
  const toggleLocalDeviceLike = usePreferencesStore((s) => s.toggleLocalDeviceLike);

  const [repeatFocusTrack, setRepeatFocusTrack] = useState<Track | null>(null);

  const displayTrack = currentTrack ?? DEV_TRACKS[0];
  const displayQueue = queue.length > 0 ? queue : DEV_TRACKS.slice(0, 5);
  const isPlaceholderPreview = !currentTrack;

  const isLocal = Boolean(displayTrack.isLocal || displayTrack.trackType === 'local');
  const isLiked = isLocal
    ? localLikedTrackIds.includes(displayTrack.id)
    : likedTrackIds.includes(displayTrack.id);

  const effectiveDuration = duration > 0 ? duration : displayTrack.durationSec;
  const isSleepActive = sleepTimer.status === 'active' || sleepTimer.status === 'fading';

  const handleToggleLike = async () => {
    const nextLiked = !isLiked;
    trigger(nextLiked ? 'like' : 'unlike');

    if (isLocal) {
      toggleLocalDeviceLike(displayTrack.id, nextLiked);
      await toggleLocalTrackLikeInDb(displayTrack.id, nextLiked);
      return;
    }
    if (!firebaseUser) return;
    toggleLocalLike(displayTrack.id, nextLiked);
    try {
      await toggleTrackLikeInFirestore(firebaseUser.uid, displayTrack, isLiked);
    } catch {
      toggleLocalLike(displayTrack.id, isLiked);
    }
  };

  return (
    <>
      <aside className="hidden xl:flex flex-col w-[312px] 2xl:w-[336px] shrink-0 bg-[#100E20]/90 border-l border-white/10 p-4 pb-24 overflow-y-auto">
        {/* Top Artwork Card with Liked button overlay */}
        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#171629]">
          <AlbumArtwork
            artwork={displayTrack.artwork}
            coverImageUrl={displayTrack.coverDataUrl}
            title={displayTrack.title}
            size="md"
            roundedClass="rounded-2xl"
          />
          <button
            type="button"
            onClick={() => void handleToggleLike()}
            aria-label={isLiked ? 'Unlike track' : 'Like track'}
            className={`absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium backdrop-blur-md transition-colors ${
              isLiked
                ? 'bg-[#171629]/85 text-[#E9D5FF] border border-[#A78BFA]/50'
                : 'bg-black/55 text-[#F4F1FA]/85 border border-white/15 hover:border-white/30'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#A78BFA] text-[#A78BFA]' : ''}`} />
            <span>{isLiked ? 'Liked' : 'Like'}</span>
          </button>
        </div>

        {/* Track Title & Artist */}
        <div className="mt-4 space-y-0.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#F4F1FA] truncate">
              {displayTrack.title}
            </h2>
            {isLocal && <HardDrive className="w-4 h-4 text-[#A78BFA] shrink-0" />}
          </div>
          <p className="text-xs text-[#E9D5FF]/70 truncate">
            {displayTrack.artistName}
            {isPlaceholderPreview ? ' · Sample preview' : ''}
          </p>
        </div>

        {/* Scrubber */}
        <div className="mt-4 space-y-1.5">
          <input
            type="range"
            aria-label="Seek track position"
            min={0}
            max={effectiveDuration || 100}
            value={Math.min(currentTime, effectiveDuration || 100)}
            onChange={(e) => seekTo(Number(e.target.value))}
            disabled={!currentTrack}
            className="w-full h-1 accent-[#A78BFA] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#E9D5FF]/55">
            <span>{formatDuration(currentTime)}</span>
            <span>{formatDuration(effectiveDuration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="mt-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              toggleShuffle();
            }}
            aria-label="Toggle shuffle"
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg ${
              shuffle ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/65 hover:text-[#F4F1FA]'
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
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#F4F1FA]/85 hover:text-[#F4F1FA]"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              trigger('playToggle');
              if (currentTrack) {
                void togglePlayPause();
              } else {
                void playTrack(displayTrack, displayQueue);
              }
            }}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-12 h-12 rounded-full bg-[#A855F7] hover:bg-[#A78BFA] text-[#F4F1FA] flex items-center justify-center shadow-lg shadow-[#A855F7]/25 transition-colors"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </motion.button>

          <button
            type="button"
            onClick={() => {
              trigger('tap');
              void playNext();
            }}
            aria-label="Next track"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#F4F1FA]/85 hover:text-[#F4F1FA]"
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
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg ${
              repeatMode !== 'off' ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/65 hover:text-[#F4F1FA]'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Utility Icons Row */}
        <div className="mt-3 pb-3 border-b border-white/10 flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setRepeatFocusTrack(displayTrack);
            }}
            title="Play this song X times"
            aria-label="Play this song X times"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5"
          >
            <Repeat2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setSleepSheetOpen(true);
            }}
            title="Sleep Mode"
            aria-label="Open Sleep Mode"
            className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg ${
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
              trigger('tap');
              toggleMute();
            }}
            aria-label={isMuted ? 'Unmute' : 'Mute'}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setSleepSheetOpen(true);
            }}
            title="Timed Queue"
            aria-label="Timed Queue settings"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#E9D5FF]/65 hover:text-[#F4F1FA] hover:bg-white/5"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>

        {/* Queue Section */}
        <div className="mt-4 flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-sm font-semibold text-[#F4F1FA]">Queue</h3>
            {queue.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  trigger('tap');
                  clearQueue();
                }}
                className="text-xs text-[#E9D5FF]/65 hover:text-[#F4F1FA]"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {displayQueue.slice(0, 6).map((item, idx) => {
              const active = currentTrack?.id === item.id;
              return (
                <div
                  key={`${item.id}-${idx}`}
                  className={`group flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#20193F] border-[#A78BFA]/45'
                      : 'bg-transparent border-transparent hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      trigger('playToggle');
                      void playTrack(item, displayQueue);
                    }}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                  >
                    <AlbumArtwork
                      artwork={item.artwork}
                      coverImageUrl={item.coverDataUrl}
                      title={item.title}
                      size="xs"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium truncate ${
                          active ? 'text-[#E9D5FF]' : 'text-[#F4F1FA]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#E9D5FF]/60 truncate">
                        {item.artistName}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      setRepeatFocusTrack(item);
                    }}
                    title="Track repeat & timer options"
                    aria-label={`Options for ${item.title}`}
                    className="p-1.5 rounded-lg text-[#E9D5FF]/45 hover:text-[#F4F1FA] opacity-70 group-hover:opacity-100"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      <SleepModeSheet
        open={Boolean(repeatFocusTrack)}
        onClose={() => setRepeatFocusTrack(null)}
        focusTrack={repeatFocusTrack}
      />
    </>
  );
}
