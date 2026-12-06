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
import { MOOD_CATEGORIES } from '@/src/dev-fixtures/catalogue';

/**
 * PHASE 2 LICENSED PROVIDER SKELETON (Audius / Jamendo)
 * Intentionally unconnected in Phase 1. Provides clean contract boundaries
 * so Phase 2 can enable licensed streaming and offline caching without UI rewrites.
 */
export class LicensedProviderSkeleton implements MusicProvider {
  readonly id: 'jamendo' | 'audius';
  private readonly displayName: string;
  private readonly attributionText: string;

  constructor(provider: 'jamendo' | 'audius') {
    this.id = provider;
    this.displayName = provider === 'jamendo' ? 'Jamendo Music (Phase 2)' : 'Audius (Phase 2)';
    this.attributionText =
      provider === 'jamendo'
        ? 'Licensed Creative Commons catalog via Jamendo API (Not connected in Phase 1)'
        : 'Decentralized artist-owned catalog via Audius API (Not connected in Phase 1)';
  }

  getCapabilities(): ProviderCapabilities {
    return {
      providerId: this.id,
      displayName: this.displayName,
      isConnected: false,
      canStream: false,
      canDownloadOffline: false,
      maxQuality: 'Phase 2 configuration required',
      territoryRestrictions: [],
      attribution: this.attributionText,
    };
  }

  private notConnectedError(): Error {
    return new Error(
      `${this.displayName} is not connected in Phase 1. Configure provider credentials in Phase 2.`,
    );
  }

  async searchTracks(query: string): Promise<SearchResults> {
    void query;
    throw this.notConnectedError();
  }

  async getTrack(trackId: string): Promise<Track | null> {
    void trackId;
    throw this.notConnectedError();
  }

  async getArtist(
    artistId: string,
  ): Promise<{ artist: Artist; tracks: Track[]; albums: Album[] } | null> {
    void artistId;
    throw this.notConnectedError();
  }

  async getAlbum(albumId: string): Promise<{ album: Album; tracks: Track[] } | null> {
    void albumId;
    throw this.notConnectedError();
  }

  async getPlaybackUrl(trackId: string): Promise<PlaybackSourceResult> {
    void trackId;
    return {
      playable: false,
      url: null,
      reason: `${this.displayName} is not yet connected.`,
      attribution: this.attributionText,
    };
  }

  async getHomeSections(moodFilter?: MoodId | null): Promise<HomeCatalogueSections> {
    void moodFilter;
    return {
      recentlyPlayed: [],
      curatedForDiscovery: [],
      featuredCollection: [],
      newReleases: [],
      hiddenGems: [],
      moods: MOOD_CATEGORIES,
      recommendedArtists: [],
      isDevelopmentData: false,
    };
  }
}
