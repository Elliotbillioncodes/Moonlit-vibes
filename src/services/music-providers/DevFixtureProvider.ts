import {
  DEV_ALBUMS,
  DEV_ARTISTS,
  DEV_ATTRIBUTION,
  DEV_TRACKS,
  MOOD_CATEGORIES,
} from '@/src/dev-fixtures/catalogue';
import type {
  Album,
  Artist,
  HomeCatalogueSections,
  MoodId,
  MusicProvider,
  PlaybackSourceResult,
  ProviderCapabilities,
  SearchResults,
  Track,
} from '@/src/types/music';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class DevFixtureProvider implements MusicProvider {
  readonly id = 'dev-fixture' as const;

  getCapabilities(): ProviderCapabilities {
    return {
      providerId: 'dev-fixture',
      displayName: 'Development Fixtures',
      isConnected: true,
      canStream: false,
      canDownloadOffline: false,
      maxQuality: 'Metadata only (no audio stream)',
      territoryRestrictions: [],
      attribution: DEV_ATTRIBUTION,
    };
  }

  async searchTracks(query: string): Promise<SearchResults> {
    await delay(180);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return {
        query,
        tracks: [],
        artists: [],
        albums: [],
        isDevelopmentData: true,
      };
    }

    const tracks = DEV_TRACKS.filter(
      (t) =>
        t.title.toLowerCase().includes(trimmed) ||
        t.artistName.toLowerCase().includes(trimmed) ||
        t.albumTitle.toLowerCase().includes(trimmed) ||
        t.genre.toLowerCase().includes(trimmed) ||
        t.moods.some((m) => m.includes(trimmed)),
    );

    const artists = DEV_ARTISTS.filter(
      (a) =>
        a.name.toLowerCase().includes(trimmed) ||
        a.genres.some((g) => g.toLowerCase().includes(trimmed)),
    );

    const albums = DEV_ALBUMS.filter(
      (al) =>
        al.title.toLowerCase().includes(trimmed) ||
        al.artistName.toLowerCase().includes(trimmed) ||
        al.genre.toLowerCase().includes(trimmed),
    );

    return {
      query,
      tracks,
      artists,
      albums,
      isDevelopmentData: true,
    };
  }

  async getTrack(trackId: string): Promise<Track | null> {
    await delay(80);
    return DEV_TRACKS.find((t) => t.id === trackId) ?? null;
  }

  async getArtist(
    artistId: string,
  ): Promise<{ artist: Artist; tracks: Track[]; albums: Album[] } | null> {
    await delay(120);
    const artist = DEV_ARTISTS.find((a) => a.id === artistId);
    if (!artist) return null;
    return {
      artist,
      tracks: DEV_TRACKS.filter((t) => t.artistId === artistId),
      albums: DEV_ALBUMS.filter((al) => al.artistId === artistId),
    };
  }

  async getAlbum(albumId: string): Promise<{ album: Album; tracks: Track[] } | null> {
    await delay(100);
    const album = DEV_ALBUMS.find((a) => a.id === albumId);
    if (!album) return null;
    return {
      album,
      tracks: DEV_TRACKS.filter((t) => t.albumId === albumId),
    };
  }

  async getPlaybackUrl(trackId: string): Promise<PlaybackSourceResult> {
    const track = DEV_TRACKS.find((t) => t.id === trackId);
    return {
      playable: false,
      url: null,
      reason: track
        ? `"${track.title}" is a Phase 1 development fixture without a licensed audio stream. Connect a licensed provider in Phase 2 to stream audio.`
        : 'No playable audio source is configured in Phase 1.',
      attribution: DEV_ATTRIBUTION,
    };
  }

  async getHomeSections(moodFilter?: MoodId | null): Promise<HomeCatalogueSections> {
    await delay(160);
    const filteredTracks = moodFilter
      ? DEV_TRACKS.filter((t) => t.moods.includes(moodFilter))
      : DEV_TRACKS;
    const filteredAlbums = moodFilter
      ? DEV_ALBUMS.filter((a) => a.moods.includes(moodFilter))
      : DEV_ALBUMS;

    return {
      recentlyPlayed: filteredTracks.slice(0, 4),
      curatedForDiscovery: filteredAlbums.slice(0, 4),
      featuredCollection: filteredTracks.slice(0, 6),
      newReleases: filteredAlbums.filter((a) => a.releaseYear >= 2026),
      hiddenGems: filteredTracks.slice(-4),
      moods: MOOD_CATEGORIES,
      recommendedArtists: DEV_ARTISTS,
      isDevelopmentData: true,
    };
  }
}
