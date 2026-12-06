import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Search as SearchIcon } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { AlbumCard } from '@/src/components/ui/AlbumCard';
import { SearchSkeleton } from '@/src/components/ui/SkeletonLoaders';
import { TrackRow } from '@/src/components/ui/TrackRow';
import { useHaptics } from '@/src/hooks/useHaptics';
import { activeMusicProvider } from '@/src/services/music-providers';
import type { Track } from '@/src/types/music';

export function SearchPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const { trigger } = useHaptics();
  const [rawQuery, setRawQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [repeatTrack, setRepeatTrack] = useState<Track | null>(null);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setRawQuery(q);
      setDebouncedQuery(q.trim());
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [rawQuery]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['provider-search', debouncedQuery],
    queryFn: () => activeMusicProvider.searchTracks(debouncedQuery),
    enabled: debouncedQuery.length > 0,
  });

  const hasResults =
    Boolean(data) &&
    (data!.tracks.length > 0 || data!.artists.length > 0 || data!.albums.length > 0);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-bold">Search</h1>
        <div className="relative max-w-2xl">
          <SearchIcon className="w-5 h-5 text-[#A78BFA] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={rawQuery}
            onChange={(e) => setRawQuery(e.target.value)}
            placeholder="Search songs, artists, albums, moods, or genres..."
            autoFocus
            className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-[#171629] border border-white/10 text-sm text-[#F4F1FA] placeholder:text-[#E9D5FF]/45 focus:outline-none focus:border-[#A78BFA] min-h-[48px]"
          />
        </div>
      </div>

      {!debouncedQuery ? (
        <div className="rounded-2xl bg-[#171629]/60 border border-white/5 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F4F1FA]">Search across the provider catalogue</p>
          <p className="text-xs text-[#E9D5FF]/60">
            Try searching &ldquo;Lunar&rdquo;, &ldquo;Afrobeats&rdquo;, &ldquo;Jazz&rdquo;, or &ldquo;Late Night&rdquo;. (Development data)
          </p>
        </div>
      ) : isLoading ? (
        <SearchSkeleton />
      ) : isError ? (
        <div className="rounded-2xl bg-[#171629] border border-rose-400/25 p-6 flex items-center gap-3 text-sm text-rose-200">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error instanceof Error ? error.message : 'Search failed.'}</span>
        </div>
      ) : !hasResults ? (
        <div className="rounded-2xl bg-[#171629]/60 border border-white/5 p-8 text-center space-y-1">
          <p className="text-sm font-medium text-[#F4F1FA]">No matches for &ldquo;{debouncedQuery}&rdquo;</p>
          <p className="text-xs text-[#E9D5FF]/60">Try a different title, genre, or mood.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {data!.tracks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Tracks</h2>
              <div className="space-y-2">
                {data!.tracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueContext={data!.tracks}
                    onOpenAlbum={(albumId) => navigate(`/album/${albumId}`)}
                    onConfigureRepeat={(t) => setRepeatTrack(t)}
                  />
                ))}
              </div>
            </section>
          )}

          {data!.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Artists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {data!.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      navigate(`/artist/${artist.id}`);
                    }}
                    className="rounded-2xl bg-[#171629]/80 border border-white/5 hover:border-[#A78BFA]/35 p-3 text-center space-y-2"
                  >
                    <div className="mx-auto w-20 h-20">
                      <AlbumArtwork
                        artwork={artist.artwork}
                        title={artist.name}
                        size="md"
                        roundedClass="rounded-full"
                      />
                    </div>
                    <p className="text-sm font-semibold truncate">{artist.name}</p>
                    <p className="text-[11px] text-[#E9D5FF]/60 truncate">
                      {artist.genres.join(' · ')}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {data!.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-semibold">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {data!.albums.map((album) => (
                  <AlbumCard key={album.id} album={album} layoutPrefix="search" />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <SleepModeSheet
        open={Boolean(repeatTrack)}
        onClose={() => setRepeatTrack(null)}
        focusTrack={repeatTrack}
      />
    </div>
  );
}
