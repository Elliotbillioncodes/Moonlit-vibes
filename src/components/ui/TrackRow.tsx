import { useState } from 'react';
import { motion } from 'framer-motion';
import { Download, HardDrive, Heart, ListPlus, Pause, Play, Repeat } from 'lucide-react';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';
import { toggleTrackLikeInFirestore } from '@/src/services/firebase/userService';
import { toggleLocalTrackLikeInDb } from '@/src/services/local-music/localMusicDb';
import { getMusicProvider } from '@/src/services/music-providers';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';
import type { Track } from '@/src/types/music';

interface TrackRowProps {
  track: Track;
  index?: number;
  queueContext?: Track[];
  onOpenAlbum?: (albumId: string) => void;
  onConfigureRepeat?: (track: Track) => void;
  onDownloadTrack?: (track: Track) => void;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function TrackRow({
  track,
  index,
  queueContext,
  onOpenAlbum,
  onConfigureRepeat,
  onDownloadTrack,
}: TrackRowProps) {
  const { firebaseUser } = useAuth();
  const { trigger } = useHaptics();
  const [likeBusy, setLikeBusy] = useState(false);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const sleepTimer = usePlayerStore((s) => s.sleepTimer);

  const likedTrackIds = usePreferencesStore((s) => s.likedTrackIds);
  const localLikedTrackIds = usePreferencesStore((s) => s.localLikedTrackIds);
  const toggleLocalLike = usePreferencesStore((s) => s.toggleLocalLike);
  const toggleLocalDeviceLike = usePreferencesStore((s) => s.toggleLocalDeviceLike);

  const isLocal = Boolean(track.isLocal || track.trackType === 'local');
  const isCurrent = currentTrack?.id === track.id;
  const isLiked = isLocal
    ? localLikedTrackIds.includes(track.id)
    : likedTrackIds.includes(track.id);

  const canDownloadOffline =
    !isLocal && track.provider !== 'local-device'
      ? getMusicProvider(track.provider).getCapabilities().canDownloadOffline
      : false;

  const handlePlayToggle = async () => {
    trigger('playToggle');
    if (isCurrent) {
      await togglePlayPause();
    } else {
      await playTrack(track, queueContext ?? [track]);
    }
  };

  const handleToggleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    const nextLiked = !isLiked;
    trigger(nextLiked ? 'like' : 'unlike');

    if (isLocal) {
      toggleLocalDeviceLike(track.id, nextLiked);
      try {
        await toggleLocalTrackLikeInDb(track.id, nextLiked);
      } catch {
        toggleLocalDeviceLike(track.id, isLiked);
      } finally {
        setLikeBusy(false);
      }
      return;
    }

    if (!firebaseUser) {
      setLikeBusy(false);
      return;
    }
    toggleLocalLike(track.id, nextLiked);
    try {
      await toggleTrackLikeInFirestore(firebaseUser.uid, track, isLiked);
    } catch {
      toggleLocalLike(track.id, isLiked);
    } finally {
      setLikeBusy(false);
    }
  };

  return (
    <motion.div
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.14 }}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
        isCurrent
          ? 'bg-[#201E38] border-[#A78BFA]/35'
          : 'bg-[#171629]/60 border-white/5 hover:bg-[#171629] hover:border-white/10'
      }`}
    >
      {typeof index === 'number' && (
        <span className="hidden sm:inline-block w-6 text-center text-xs font-mono tabular-nums text-[#E9D5FF]/50">
          {String(index + 1).padStart(2, '0')}
        </span>
      )}

      <button
        type="button"
        onClick={handlePlayToggle}
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="relative shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A78BFA]"
      >
        <AlbumArtwork
          artwork={track.artwork}
          coverImageUrl={track.coverDataUrl}
          title={track.title}
          size="sm"
          roundedClass="rounded-lg"
        />
        <span
          className={`absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-4 h-4 text-[#F4F1FA] fill-current" />
          ) : (
            <Play className="w-4 h-4 text-[#F4F1FA] fill-current ml-0.5" />
          )}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePlayToggle}
            className={`text-sm font-medium truncate text-left hover:underline ${
              isCurrent ? 'text-[#A78BFA]' : 'text-[#F4F1FA]'
            }`}
          >
            {track.title}
          </button>
          {isLocal && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-medium text-[#E9D5FF]/80 shrink-0">
              <HardDrive className="w-2.5 h-2.5 text-[#A78BFA]" />
              On this device
            </span>
          )}
          {isCurrent && sleepTimer.repeatTotal > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-[#A78BFA] shrink-0">
              Play {sleepTimer.repeatCount} of {sleepTimer.repeatTotal}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#E9D5FF]/65 truncate">
          <span className="truncate">{track.artistName}</span>
          <span aria-hidden="true">·</span>
          {onOpenAlbum && !isLocal ? (
            <button
              type="button"
              onClick={() => {
                trigger('albumOpen');
                onOpenAlbum(track.albumId);
              }}
              className="truncate hover:text-[#E9D5FF] transition-colors"
            >
              {track.albumTitle}
            </button>
          ) : (
            <span className="truncate">{track.albumTitle}</span>
          )}
          <span className="hidden md:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline truncate text-[#E9D5FF]/45">{track.attribution}</span>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {onConfigureRepeat && (
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onConfigureRepeat(track);
            }}
            title="Play this song X times"
            aria-label={`Set repeat count for ${track.title}`}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA] hover:bg-white/5 transition-colors"
          >
            <Repeat className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            trigger('tap');
            addToQueue(track);
          }}
          title="Add to queue"
          aria-label={`Add ${track.title} to queue`}
          className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA] hover:bg-white/5 transition-colors"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        {canDownloadOffline && onDownloadTrack && (
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onDownloadTrack(track);
            }}
            title="Download for in-app offline playback"
            aria-label={`Download ${track.title}`}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA] hover:bg-white/5 transition-colors"
          >
            <Download className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleLike}
          disabled={likeBusy}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors ${
            isLiked
              ? 'text-[#A78BFA] hover:text-[#E9D5FF]'
              : 'text-[#E9D5FF]/50 hover:text-[#F4F1FA]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        <span className="w-11 text-right text-xs font-mono tabular-nums text-[#E9D5FF]/55">
          {formatDuration(track.durationSec)}
        </span>
      </div>
    </motion.div>
  );
}
