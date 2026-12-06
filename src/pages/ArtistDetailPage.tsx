import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { AlbumCard } from '@/src/components/ui/AlbumCard';
import { TrackRow } from '@/src/components/ui/TrackRow';
import { useHaptics } from '@/src/hooks/useHaptics';
import { activeMusicProvider } from '@/src/services/music-providers';
import type { Track } from '@/src/types/music';

export function ArtistDetailPage() {
  const { artistId } = useParams<{ artistId: string }>();
  const navigate = useNavigate();
  const { trigger } = useHaptics();
  const [repeatTrack, setRepeatTrack] = useState<Track | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['artist', artistId],
    queryFn: () => activeMusicProvider.getArtist(artistId || ''),
    enabled: Boolean(artistId),
  });

  if (isLoading) {
    return <div className="h-64 rounded-2xl bg-[#171629] animate-pulse" />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl bg-[#171629] border border-white/10 p-8 text-center space-y-4">
        <p className="text-sm text-[#E9D5FF]/75">Artist not found.</p>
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

  const { artist, albums, tracks } = data;

  return (
    <div className="space-y-8">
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

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
        <div className="w-36 h-36 shrink-0">
          <AlbumArtwork
            artwork={artist.artwork}
            title={artist.name}
            size="md"
            roundedClass="rounded-full"
          />
        </div>
        <div className="space-y-2">
          <p className="text-xs text-[#E9D5FF]/65">
            Artist · {artist.genres.join(' · ')} · {artist.attribution}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F4F1FA]">{artist.name}</h1>
          <p className="text-sm text-[#E9D5FF]/75 max-w-xl">{artist.bio}</p>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Albums</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {albums.map((album) => (
            <AlbumCard key={album.id} album={album} layoutPrefix="grid" />
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tracks</h2>
        <div className="space-y-2">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueContext={tracks}
              onOpenAlbum={(albumId) => navigate(`/album/${albumId}`)}
              onConfigureRepeat={(t) => setRepeatTrack(t)}
            />
          ))}
        </div>
      </section>

      <SleepModeSheet
        open={Boolean(repeatTrack)}
        onClose={() => setRepeatTrack(null)}
        focusTrack={repeatTrack}
      />
    </div>
  );
}
