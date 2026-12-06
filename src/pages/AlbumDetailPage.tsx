import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, Moon, Play } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { ALBUM_SPRING, AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { TrackRow } from '@/src/components/ui/TrackRow';
import { useHaptics } from '@/src/hooks/useHaptics';
import { activeMusicProvider } from '@/src/services/music-providers';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import type { Track } from '@/src/types/music';

export function AlbumDetailPage() {
  const { albumId } = useParams<{ albumId: string }>();
  const [searchParams] = useSearchParams();
  const layoutPrefix = searchParams.get('from') || 'grid';
  const navigate = useNavigate();
  const { trigger } = useHaptics();

  const playTrack = usePlayerStore((s) => s.playTrack);
  const startDurationTimer = usePlayerStore((s) => s.startDurationTimer);
  const [repeatTrack, setRepeatTrack] = useState<Track | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['album', albumId],
    queryFn: () => activeMusicProvider.getAlbum(albumId || ''),
    enabled: Boolean(albumId),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-24 rounded-lg bg-[#171629]" />
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="w-56 h-56 rounded-2xl bg-[#171629]" />
          <div className="flex-1 space-y-3 py-4">
            <div className="h-8 w-64 rounded bg-[#171629]" />
            <div className="h-4 w-48 rounded bg-[#171629]" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl bg-[#171629] border border-white/10 p-8 text-center space-y-4">
        <p className="text-sm text-[#E9D5FF]/75">Album could not be found.</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold"
        >
          Go Back
        </button>
      </div>
    );
  }

  const { album, tracks } = data;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-8"
    >
      <button
        type="button"
        onClick={() => {
          trigger('tap');
          navigate(-1);
        }}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E9D5FF] min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Shared-Element Hero Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end gap-6 sm:gap-8">
        <AlbumArtwork
          artwork={album.artwork}
          title={album.title}
          layoutId={`album-cover-${layoutPrefix}-${album.id}`}
          size="lg"
          roundedClass="rounded-2xl shadow-2xl"
        />

        <div className="space-y-3 flex-1 min-w-0">
          <p className="text-xs text-[#E9D5FF]/65">
            Album · {album.genre} · {album.releaseYear} · {album.attribution}
          </p>
          <motion.h1
            layoutId={`album-title-${layoutPrefix}-${album.id}`}
            transition={ALBUM_SPRING}
            className="text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F1FA]"
          >
            {album.title}
          </motion.h1>
          <p className="text-sm text-[#E9D5FF]/80">
            <button
              type="button"
              onClick={() => navigate(`/artist/${album.artistId}`)}
              className="font-semibold text-[#A78BFA] hover:underline"
            >
              {album.artistName}
            </button>
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">{tracks.length} tracks</span>
          </p>
          <p className="text-xs sm:text-sm text-[#E9D5FF]/70 max-w-xl leading-relaxed">
            {album.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                trigger('playToggle');
                if (tracks[0]) void playTrack(tracks[0], tracks);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] min-h-[44px]"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Album
            </motion.button>
            <button
              type="button"
              onClick={() => {
                trigger('success');
                if (tracks[0]) void playTrack(tracks[0], tracks);
                startDurationTimer({
                  mode: 'duration',
                  durationMinutes: 30,
                  fadeOut: true,
                  gentleVolume: true,
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#171629] border border-white/15 text-sm font-medium text-[#F4F1FA] hover:border-[#A78BFA] min-h-[44px]"
            >
              <Moon className="w-4 h-4 text-[#A78BFA]" />
              Sleep Timer (30m)
            </button>
          </div>
        </div>
      </div>

      {/* Tracklist */}
      <section className="space-y-2.5">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            queueContext={tracks}
            onConfigureRepeat={(t) => setRepeatTrack(t)}
          />
        ))}
      </section>

      <SleepModeSheet
        open={Boolean(repeatTrack)}
        onClose={() => setRepeatTrack(null)}
        focusTrack={repeatTrack}
      />
    </motion.div>
  );
}
