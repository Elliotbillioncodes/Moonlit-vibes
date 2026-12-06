import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DownloadCloud, HardDrive, Heart, ListMusic, Lock, Moon, Trash2, UserCheck } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LocalMusicLibraryPanel } from '@/src/components/local-music/LocalMusicLibraryPanel';
import { AlbumCard } from '@/src/components/ui/AlbumCard';
import { useAuth } from '@/src/contexts/AuthContext';
import { DEV_ALBUMS } from '@/src/dev-fixtures/catalogue';
import { useHaptics } from '@/src/hooks/useHaptics';
import {
  listArtistFollows,
  listDownloadRecords,
  listTrackLikes,
  listUserPlaylists,
} from '@/src/services/firebase/userService';
import { listLocalTracks, localRecordToTrack } from '@/src/services/local-music/localMusicDb';
import { listProviderCapabilities } from '@/src/services/music-providers';
import {
  deleteLocalDownload,
  formatBytes,
  getLocalDownloadRecords,
  getOfflineStorageUsage,
} from '@/src/services/offline/indexedDbStorage';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import type { DownloadRecord } from '@/src/types/music';

type LibraryTab = 'liked' | 'playlists' | 'albums' | 'artists' | 'downloads' | 'device';

const TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: 'liked', label: 'Liked Songs' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'device', label: 'On This Device' },
];

export function LibraryPage() {
  const { firebaseUser } = useAuth();
  const { trigger } = useHaptics();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const startDurationTimer = usePlayerStore((s) => s.startDurationTimer);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const initialTab = (searchParams.get('tab') as LibraryTab) || 'liked';
  const [activeTab, setActiveTab] = useState<LibraryTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'liked',
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab') as LibraryTab | null;
    if (paramTab && TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const uid = firebaseUser?.uid;

  const likesQuery = useQuery({
    queryKey: ['library-likes', uid],
    queryFn: () => listTrackLikes(uid!, 50),
    enabled: Boolean(uid) && activeTab === 'liked',
  });

  const localLikesQuery = useQuery({
    queryKey: ['library-local-likes'],
    queryFn: async () => {
      const all = await listLocalTracks();
      return all.filter((t) => t.likedLocal);
    },
    enabled: activeTab === 'liked',
  });

  const playlistsQuery = useQuery({
    queryKey: ['library-playlists', uid],
    queryFn: () => listUserPlaylists(uid!, 25),
    enabled: Boolean(uid) && activeTab === 'playlists',
  });

  const artistsQuery = useQuery({
    queryKey: ['library-artists', uid],
    queryFn: () => listArtistFollows(uid!, 50),
    enabled: Boolean(uid) && activeTab === 'artists',
  });

  const downloadsQuery = useQuery({
    queryKey: ['library-downloads', uid],
    queryFn: async () => {
      const [localRecords, cloudRecords, usage] = await Promise.all([
        getLocalDownloadRecords(uid!),
        listDownloadRecords(uid!, 50),
        getOfflineStorageUsage(uid!),
      ]);
      const mergedMap = new Map<string, DownloadRecord>();
      for (const r of [...cloudRecords, ...localRecords]) {
        mergedMap.set(r.id, r);
      }
      return {
        records: Array.from(mergedMap.values()),
        usage,
      };
    },
    enabled: Boolean(uid) && activeTab === 'downloads',
  });

  const anyOfflineProvider = listProviderCapabilities().some((c) => c.canDownloadOffline);

  const switchTab = (tab: LibraryTab) => {
    trigger('selection');
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Your Library</h1>
          <p className="text-xs text-[#E9D5FF]/65 mt-1">
            Cloud-synced likes &amp; playlists stay separate from private on-device audio files
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#171629] border border-white/5 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[40px] ${
              activeTab === tab.id
                ? 'bg-[#A78BFA] text-[#090912]'
                : 'text-[#E9D5FF]/75 hover:text-[#F4F1FA]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Liked Songs */}
      {activeTab === 'liked' && (
        <div className="space-y-4">
          {likesQuery.isLoading ? (
            <div className="h-32 rounded-2xl bg-[#171629] animate-pulse" />
          ) : (likesQuery.data?.length ?? 0) === 0 && (localLikesQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-2xl bg-[#171629]/70 border border-white/10 p-10 text-center space-y-2">
              <Heart className="w-7 h-7 text-[#A78BFA] mx-auto" />
              <h2 className="text-base font-semibold">No liked songs yet</h2>
              <p className="text-xs text-[#E9D5FF]/65 max-w-md mx-auto">
                Tap the heart icon on any track to save it here. Local device likes remain private on this device.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {localLikesQuery.data?.map((rec) => {
                const track = localRecordToTrack(rec);
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => void playTrack(track, [track])}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#171629] border border-white/10 hover:border-[#A78BFA]/40 text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium truncate">{rec.title}</span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-[#E9D5FF]/75">
                          <HardDrive className="w-2.5 h-2.5 text-[#A78BFA]" />
                          On this device
                        </span>
                      </div>
                      <p className="text-xs text-[#E9D5FF]/65 truncate">
                        {rec.artistName} · {rec.albumTitle}
                      </p>
                    </div>
                  </button>
                );
              })}

              {likesQuery.data?.map((item) => (
                <button
                  key={item.trackId}
                  type="button"
                  onClick={() => navigate(`/album/${item.albumId}`)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#171629] border border-white/10 hover:border-[#A78BFA]/40 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-xs text-[#E9D5FF]/65 truncate">
                      {item.artistName} · {item.provider}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Playlists */}
      {activeTab === 'playlists' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#171629] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ListMusic className="w-4 h-4 text-[#A78BFA]" />
                <span>Playlist Management</span>
              </div>
              <p className="text-xs text-[#E9D5FF]/65">
                Full playlist creation and collaborative editing arrive in Phase 3. Sleep Timer mode is ready now.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                trigger('success');
                startDurationTimer({
                  mode: 'sleep_mood',
                  durationMinutes: 30,
                  fadeOut: true,
                  gentleVolume: true,
                });
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA]/20 text-[#E9D5FF] text-xs font-semibold hover:bg-[#A78BFA]/30 min-h-[42px] shrink-0"
            >
              <Moon className="w-4 h-4 text-[#A78BFA]" />
              Sleep Mode (30m)
            </button>
          </div>

          {playlistsQuery.isLoading ? (
            <div className="h-32 rounded-2xl bg-[#171629] animate-pulse" />
          ) : (playlistsQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-2xl bg-[#171629]/70 border border-white/10 p-10 text-center space-y-2">
              <p className="text-sm font-semibold">No playlists saved yet</p>
              <p className="text-xs text-[#E9D5FF]/65">
                Full library and playlist builder launches in Phase 3 (Coming soon).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {playlistsQuery.data!.map((pl) => (
                <div
                  key={pl.id}
                  className="rounded-2xl bg-[#171629] border border-white/10 p-4 space-y-2"
                >
                  <h3 className="text-sm font-semibold">{pl.title}</h3>
                  <p className="text-xs text-[#E9D5FF]/65">{pl.description || 'Personal playlist'}</p>
                  <p className="text-xs font-mono tabular-nums text-[#E9D5FF]/50">
                    {pl.trackCount} tracks
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Albums */}
      {activeTab === 'albums' && (
        <div className="space-y-4">
          <p className="text-xs text-[#E9D5FF]/65">
            Development data · Catalogue albums available for inspection (saved albums arrive in Phase 3)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {DEV_ALBUMS.map((album) => (
              <AlbumCard key={album.id} album={album} layoutPrefix="grid" />
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Artists */}
      {activeTab === 'artists' && (
        <div className="space-y-4">
          {artistsQuery.isLoading ? (
            <div className="h-32 rounded-2xl bg-[#171629] animate-pulse" />
          ) : (artistsQuery.data?.length ?? 0) === 0 ? (
            <div className="rounded-2xl bg-[#171629]/70 border border-white/10 p-10 text-center space-y-2">
              <UserCheck className="w-7 h-7 text-[#A78BFA] mx-auto" />
              <h2 className="text-base font-semibold">No followed artists yet</h2>
              <p className="text-xs text-[#E9D5FF]/65">
                Artist following and full discography sync arrive in Phase 3.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {artistsQuery.data!.map((a) => (
                <button
                  key={a.artistId}
                  type="button"
                  onClick={() => navigate(`/artist/${a.artistId}`)}
                  className="rounded-2xl bg-[#171629] border border-white/10 p-4 text-left"
                >
                  <p className="text-sm font-semibold">{a.artistName}</p>
                  <p className="text-xs text-[#E9D5FF]/60">{a.provider}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Offline Downloads Shell */}
      {activeTab === 'downloads' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#171629] border border-white/10 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-[#A78BFA]" />
                <div>
                  <h2 className="text-base font-semibold">In-App Offline Downloads</h2>
                  <p className="text-xs text-[#E9D5FF]/65">
                    Encrypted IndexedDB storage · Plays inside Moonlit Vibes only (never exports raw audio files)
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#E9D5FF]/70">
                {downloadsQuery.data
                  ? `${formatBytes(downloadsQuery.data.usage.usedBytes)} used of ${formatBytes(downloadsQuery.data.usage.quotaBytes)} quota`
                  : 'Calculating storage...'}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-[#090912] overflow-hidden">
              <div
                className="h-full bg-[#A78BFA]"
                style={{
                  width: downloadsQuery.data
                    ? `${Math.min(
                        100,
                        Math.max(
                          2,
                          Math.round(
                            (downloadsQuery.data.usage.usedBytes /
                              Math.max(1, downloadsQuery.data.usage.quotaBytes)) *
                              100,
                          ),
                        ),
                      )}%`
                    : '0%',
                }}
              />
            </div>

            {!anyOfflineProvider && (
              <div className="rounded-xl bg-[#090912]/70 border border-white/10 p-4 text-xs text-[#E9D5FF]/75 leading-relaxed">
                Offline downloading is currently inactive because the Phase 1 Development Fixture provider reports <span className="font-mono text-[#A78BFA]">canDownloadOffline = false</span>. Connect a licensed catalogue with offline rights in Phase 2 to enable track downloads. To play your own audio files offline right now, open the <button type="button" onClick={() => switchTab('device')} className="text-[#A78BFA] underline">On This Device</button> tab.
              </div>
            )}
          </div>

          {downloadsQuery.isLoading ? (
            <div className="h-28 rounded-2xl bg-[#171629] animate-pulse" />
          ) : (downloadsQuery.data?.records.length ?? 0) === 0 ? (
            <div className="rounded-2xl bg-[#171629]/70 border border-white/10 p-10 text-center space-y-2">
              <DownloadCloud className="w-7 h-7 text-[#A78BFA] mx-auto" />
              <p className="text-sm font-semibold">No offline downloads queued</p>
              <p className="text-xs text-[#E9D5FF]/65">
                Download states (<span className="font-mono">queued · downloading · downloaded · failed</span>) appear here once a licensed offline provider is active.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {downloadsQuery.data!.records.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#171629] border border-white/10"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{rec.title}</p>
                    <p className="text-xs text-[#E9D5FF]/65 truncate">
                      {rec.artistName} · {rec.status} · {formatBytes(rec.bytesStored)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteLocalDownload(rec.id);
                      void downloadsQuery.refetch();
                    }}
                    aria-label={`Remove download ${rec.title}`}
                    className="p-2 text-[#E9D5FF]/60 hover:text-rose-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 6: On This Device (Local Music) */}
      {activeTab === 'device' && <LocalMusicLibraryPanel />}
    </div>
  );
}
