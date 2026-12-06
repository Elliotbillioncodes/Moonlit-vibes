import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightCircle,
  Car,
  CloudRain,
  Disc,
  Dumbbell,
  Heart,
  History,
  Laptop,
  Leaf,
  Moon,
  PartyPopper,
  Play,
  RotateCw,
  Smile,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { SleepModeSheet } from '@/src/components/player/SleepModeSheet';
import { ALBUM_SPRING, AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { AlbumCard } from '@/src/components/ui/AlbumCard';
import { HomeSkeleton } from '@/src/components/ui/SkeletonLoaders';
import { TrackRow } from '@/src/components/ui/TrackRow';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';
import { activeMusicProvider } from '@/src/services/music-providers';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import type { MoodId, Track } from '@/src/types/music';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning.';
  if (hour < 18) return 'Good Afternoon.';
  return 'Good Evening.';
}

const MOOD_ICONS: Record<MoodId, typeof Moon> = {
  relax: Leaf,
  workout: Dumbbell,
  focus: Laptop,
  party: PartyPopper,
  sleep: Moon,
  romantic: Heart,
  happy: Smile,
  'late-night': Moon,
  driving: Car,
  sad: CloudRain,
  nostalgic: History,
};

export function HomePage() {
  const { userProfile } = useAuth();
  const { trigger } = useHaptics();
  const navigate = useNavigate();

  const [selectedMood, setSelectedMood] = useState<MoodId | null>(null);
  const [showAllMoods, setShowAllMoods] = useState(false);
  const [heroSlide, setHeroSlide] = useState(0);
  const [repeatTrack, setRepeatTrack] = useState<Track | null>(null);

  const playTrack = usePlayerStore((s) => s.playTrack);
  const startDurationTimer = usePlayerStore((s) => s.startDurationTimer);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home-sections', selectedMood],
    queryFn: () => activeMusicProvider.getHomeSections(selectedMood),
  });

  const greeting = useMemo(() => getGreeting(), []);
  const firstName = userProfile?.displayName?.split(' ')[0] || 'Listener';

  const handleStartSleepMoodMode = async () => {
    if (!data) return;
    trigger('success');
    const pool = data.featuredCollection.length > 0 ? data.featuredCollection : data.recentlyPlayed;
    if (pool.length > 0) {
      await playTrack(pool[0], pool);
    }
    startDurationTimer({
      mode: 'sleep_mood',
      durationMinutes: 30,
      fadeOut: true,
      fadeOutDurationSec: 15,
      gentleVolume: true,
    });
  };

  if (isLoading) {
    return <HomeSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl bg-[#171629] border border-white/10 p-8 text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-[#A78BFA] mx-auto" />
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Unable to load catalogue</h2>
          <p className="text-xs text-[#E9D5FF]/70">
            {error instanceof Error ? error.message : 'Please try again.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold min-h-[44px]"
        >
          <RotateCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  const orderedMoods = showAllMoods ? data.moods : data.moods.slice(0, 8);

  return (
    <div className="space-y-8">
      {/* Hero Banner matching template composition */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 min-h-[225px] sm:min-h-[248px] bg-gradient-to-r from-[#1A103D] via-[#2A155E] to-[#140B2E] p-6 sm:p-8 flex flex-col justify-between">
        {/* Atmospheric Glowing Moon + Clouds + Headphone Listener Silhouette (SVG backdrop) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 900 280"
          preserveAspectRatio="xMaxYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <defs>
            <radialGradient id="hero-moon-glow" cx="76%" cy="42%" r="36%">
              <stop offset="0%" stopColor="#F3E8FF" stopOpacity="0.95" />
              <stop offset="32%" stopColor="#C084FC" stopOpacity="0.82" />
              <stop offset="65%" stopColor="#7C3AED" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#1A103D" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="hero-left-scrim" x1="0%" y1="0%" x2="72%" y2="0%">
              <stop offset="0%" stopColor="#140D2B" stopOpacity="0.96" />
              <stop offset="65%" stopColor="#1E1342" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#1E1342" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          <rect width="900" height="280" fill="url(#hero-moon-glow)" />
          <circle cx="695" cy="118" r="82" fill="#E9D5FF" fillOpacity="0.9" />
          <circle cx="672" cy="96" r="18" fill="#C084FC" fillOpacity="0.32" />
          <circle cx="728" cy="142" r="24" fill="#A855F7" fillOpacity="0.26" />

          {/* Billowing Moonlit Clouds */}
          <path
            d="M360 280 Q 420 190 500 225 Q 560 165 650 215 Q 720 175 810 220 Q 860 195 900 225 L 900 280 Z"
            fill="#2E1065"
            fillOpacity="0.82"
          />
          <path
            d="M460 280 Q 540 215 620 245 Q 710 205 790 245 Q 850 225 900 248 L 900 280 Z"
            fill="#140A2E"
            fillOpacity="0.94"
          />

          {/* Silhouette of listener with headphones gazing at moon */}
          <g fill="#070510" transform="translate(740, 108)">
            <path d="M22 172 C24 128 38 106 54 96 C46 84 44 66 54 52 C64 38 84 38 94 50 C102 60 100 78 90 88 C108 102 118 128 120 172 Z" />
            <circle cx="72" cy="64" r="19" />
            {/* Headphones arc + earcup */}
            <path
              d="M52 64 C52 44 92 44 92 64"
              fill="none"
              stroke="#1E103C"
              strokeWidth="4.5"
            />
            <rect x="64" y="56" width="14" height="20" rx="6" fill="#2A1652" />
          </g>

          <rect width="900" height="280" fill="url(#hero-left-scrim)" />
        </svg>

        <div className="relative z-10 max-w-lg space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-[11px] font-medium text-[#E9D5FF]">
            <span>Welcome back, {firstName}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-none text-balance">
            {heroSlide === 0 ? (
              <>
                <span className="text-[#C084FC]">{greeting.split(' ')[0]}</span>{' '}
                <span className="text-[#F4F1FA]">{greeting.split(' ').slice(1).join(' ')}</span>
              </>
            ) : heroSlide === 1 ? (
              <span className="text-[#F4F1FA]">Play On This Device.</span>
            ) : (
              <span className="text-[#F4F1FA]">Restful Sleep Mode.</span>
            )}
          </h1>

          <p className="text-sm text-[#E9D5FF]/85">
            {heroSlide === 0
              ? "Let's find your next favourite song. (Development data)"
              : heroSlide === 1
                ? 'Import local MP3, M4A, WAV, OGG, or FLAC tracks privately.'
                : 'Attach a gentle volume fade-out timer to any listening session.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                trigger('playToggle');
                if (heroSlide === 1) {
                  navigate('/library?tab=device');
                } else if (heroSlide === 2) {
                  void handleStartSleepMoodMode();
                } else if (data.featuredCollection[0]) {
                  void playTrack(data.featuredCollection[0], data.featuredCollection);
                }
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#C084FC] to-[#A855F7] text-[#090912] text-xs sm:text-sm font-semibold hover:brightness-110 transition-all min-h-[42px]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {heroSlide === 1
                  ? 'Open Local Music'
                  : heroSlide === 2
                    ? 'Start Sleep Timer'
                    : 'Start Discovering'}
              </span>
            </motion.button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/search');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/5 border border-white/25 text-xs sm:text-sm font-medium text-[#F4F1FA] hover:bg-white/10 transition-colors min-h-[42px]"
            >
              <ArrowRightCircle className="w-4 h-4 text-[#E9D5FF]" />
              <span>Explore</span>
            </button>
          </div>
        </div>

        {/* Hero Carousel Indicators */}
        <div className="relative z-10 flex items-center justify-center gap-2 pt-4">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Hero slide ${idx + 1}`}
              onClick={() => {
                trigger('tap');
                setHeroSlide(idx);
              }}
              className={`h-1 rounded-full transition-all ${
                heroSlide === idx ? 'w-7 bg-[#F4F1FA]' : 'w-3 bg-white/30 hover:bg-white/50'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Explore by Mood */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">Explore by Mood</h2>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              setShowAllMoods(!showAllMoods);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#E9D5FF]/75 hover:text-[#F4F1FA]"
          >
            <span>{showAllMoods ? 'Show fewer' : 'See all'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {orderedMoods.map((mood) => {
            const Icon = MOOD_ICONS[mood.id] ?? Sparkles;
            const active = selectedMood === mood.id;
            return (
              <motion.button
                key={mood.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  trigger('selection');
                  setSelectedMood(active ? null : mood.id);
                }}
                style={{
                  background: `radial-gradient(circle at 50% 30%, ${mood.accentHex}44, ${mood.gradientFrom} 75%, ${mood.gradientTo})`,
                }}
                className={`relative overflow-hidden rounded-xl aspect-[1.25/1] p-3 flex flex-col items-center justify-between border transition-all ${
                  active
                    ? 'border-[#C084FC] ring-2 ring-[#A855F7]/60'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <span className="flex-1 flex items-center justify-center">
                  <Icon className="w-6 h-6 text-white drop-shadow" />
                </span>
                <span className="text-xs font-semibold text-[#F4F1FA] truncate w-full text-center">
                  {mood.id === 'relax' ? 'Chill' : mood.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        {selectedMood === 'sleep' && (
          <div className="rounded-xl bg-[#171629] border border-[#A78BFA]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Moon className="w-5 h-5 text-[#A78BFA] shrink-0" />
              <div>
                <p className="text-sm font-semibold text-[#F4F1FA]">Sleep Playlist Mode</p>
                <p className="text-xs text-[#E9D5FF]/70">
                  Start Sleep mood playback with a 30-minute timer and gentle volume fade already attached.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleStartSleepMoodMode()}
              className="px-4 py-2 rounded-xl bg-[#A78BFA] text-[#090912] text-xs font-semibold hover:bg-[#E9D5FF] shrink-0 min-h-[40px]"
            >
              Start Sleep Session
            </button>
          </div>
        )}
      </section>

      {/* Discovery Collections (5-card visual row matching template, transparently labelled Development data) */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">
              Discovery Collections
            </h2>
            <p className="text-xs text-[#E9D5FF]/60">
              Development data · Catalogue sampler albums
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              navigate('/library?tab=albums');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#E9D5FF]/75 hover:text-[#F4F1FA]"
          >
            <span>See all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {/* Featured Wave Card matching first card in template */}
          <motion.button
            type="button"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.97 }}
            transition={ALBUM_SPRING}
            onClick={() => {
              trigger('albumOpen');
              if (data.curatedForDiscovery[0]) {
                navigate(`/album/${data.curatedForDiscovery[0].id}?from=grid`);
              }
            }}
            className="relative overflow-hidden rounded-xl aspect-square sm:aspect-[1.1/1] p-4 text-left flex flex-col justify-end border border-white/15 bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#3B0764]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 200 200"
              className="absolute inset-0 w-full h-full opacity-45"
            >
              <path
                d="M0 90 Q 60 40 120 85 T 200 70 L 200 200 L 0 200 Z"
                fill="#E9D5FF"
                fillOpacity="0.22"
              />
              <path
                d="M0 130 Q 70 80 140 120 T 200 110 L 200 200 L 0 200 Z"
                fill="#4C1D95"
                fillOpacity="0.4"
              />
            </svg>
            <div className="relative z-10 flex items-end justify-between gap-2">
              <div className="leading-tight">
                <p className="text-base font-bold font-display text-white">Catalogue</p>
                <p className="text-base font-bold font-display text-white/95">Sampler</p>
              </div>
              <span className="w-8 h-8 rounded-full bg-white text-[#090912] flex items-center justify-center shrink-0 shadow">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </span>
            </div>
          </motion.button>

          {data.curatedForDiscovery.slice(0, 4).map((album) => (
            <motion.button
              key={album.id}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              transition={ALBUM_SPRING}
              onClick={() => {
                trigger('albumOpen');
                navigate(`/album/${album.id}?from=grid`);
              }}
              className="group relative overflow-hidden rounded-xl aspect-square sm:aspect-[1.1/1] text-left border border-white/10 hover:border-[#A78BFA]/50 bg-[#171629]"
            >
              <AlbumArtwork
                artwork={album.artwork}
                title={album.title}
                layoutId={`album-cover-grid-${album.id}`}
                size="md"
                roundedClass="rounded-xl"
                className="h-full w-full border-0"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <motion.p
                    layoutId={`album-title-grid-${album.id}`}
                    transition={ALBUM_SPRING}
                    className="text-xs sm:text-sm font-semibold text-white truncate"
                  >
                    {album.title}
                  </motion.p>
                  <p className="text-[11px] text-[#E9D5FF]/75 truncate">{album.artistName}</p>
                </div>
                <span className="w-7 h-7 rounded-full bg-white text-[#090912] flex items-center justify-center shrink-0 shadow group-hover:scale-105 transition-transform">
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Recently Played */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">Recently Played</h2>
            <p className="text-xs text-[#E9D5FF]/60">
              Pick up where you left off · Development data
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              navigate('/search');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#E9D5FF]/75 hover:text-[#F4F1FA]"
          >
            <span>See all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {data.recentlyPlayed.length === 0 ? (
          <p className="text-xs text-[#E9D5FF]/60">No tracks matched this filter.</p>
        ) : (
          <div className="space-y-2">
            {data.recentlyPlayed.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={data.recentlyPlayed}
                onOpenAlbum={(albumId) => navigate(`/album/${albumId}?from=grid`)}
                onConfigureRepeat={(t) => setRepeatTrack(t)}
              />
            ))}
          </div>
        )}
      </section>

      {/* New Releases */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">New Releases</h2>
            <p className="text-xs text-[#E9D5FF]/60">Development data · 2026 fixture albums</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {data.newReleases.map((album) => (
            <AlbumCard key={album.id} album={album} layoutPrefix="new" />
          ))}
        </div>
      </section>

      {/* Hidden Gems & Recommended Artists */}
      <section className="space-y-3.5">
        <div className="flex items-center gap-2">
          <Disc className="w-4 h-4 text-[#A78BFA]" />
          <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">Hidden Gems</h2>
        </div>
        <div className="space-y-2">
          {data.hiddenGems.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueContext={data.hiddenGems}
              onOpenAlbum={(albumId) => navigate(`/album/${albumId}?from=grid`)}
              onConfigureRepeat={(t) => setRepeatTrack(t)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-semibold text-[#F4F1FA]">Recommended Artists</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {data.recommendedArtists.map((artist) => (
            <motion.button
              key={artist.id}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                trigger('selection');
                navigate(`/artist/${artist.id}`);
              }}
              className="rounded-2xl bg-[#171629]/80 border border-white/5 hover:border-[#A78BFA]/35 p-3 text-center space-y-2 transition-colors"
            >
              <div className="mx-auto w-20 h-20">
                <AlbumArtwork
                  artwork={artist.artwork}
                  title={artist.name}
                  size="md"
                  roundedClass="rounded-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#F4F1FA] truncate">
                  {artist.name}
                </p>
                <p className="text-[11px] text-[#E9D5FF]/60 truncate">
                  {artist.genres.join(' · ')}
                </p>
              </div>
            </motion.button>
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
