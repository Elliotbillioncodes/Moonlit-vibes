export type ProviderId = 'dev-fixture' | 'jamendo' | 'audius';

export type MoodId =
  | 'focus'
  | 'relax'
  | 'late-night'
  | 'workout'
  | 'driving'
  | 'romantic'
  | 'sad'
  | 'happy'
  | 'party'
  | 'sleep'
  | 'nostalgic';

export interface MoodCategory {
  id: MoodId;
  label: string;
  subtitle: string;
  accentHex: string;
  gradientFrom: string;
  gradientTo: string;
}

export interface ArtworkSpec {
  seed: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  motif: 'lunar' | 'horizon' | 'prism' | 'waves' | 'eclipse' | 'orb';
}

export interface Artist {
  id: string;
  name: string;
  genres: string[];
  bio: string;
  artwork: ArtworkSpec;
  provider: ProviderId;
  attribution: string;
  isDevelopmentData: boolean;
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  releaseYear: number;
  genre: string;
  moods: MoodId[];
  trackIds: string[];
  description: string;
  artwork: ArtworkSpec;
  provider: ProviderId;
  attribution: string;
  isDevelopmentData: boolean;
}

export interface Track {
  id: string;
  trackType?: 'catalogue' | 'local';
  isLocal?: boolean;
  title: string;
  artistId: string;
  artistName: string;
  albumId: string;
  albumTitle: string;
  durationSec: number;
  genre: string;
  moods: MoodId[];
  language: string;
  releaseYear: number;
  artwork: ArtworkSpec;
  coverDataUrl?: string;
  folderPath?: string;
  storageMode?: 'link' | 'copy';
  provider: ProviderId | 'local-device';
  attribution: string;
  isDevelopmentData: boolean;
}

export type LocalStorageMode = 'link' | 'copy';

export interface LocalTrackRecord {
  id: string;
  type: 'local';
  title: string;
  artistName: string;
  albumTitle: string;
  year?: number;
  trackNumber?: number;
  durationSec: number;
  folderPath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageMode: LocalStorageMode;
  coverDataUrl?: string;
  artwork: ArtworkSpec;
  addedAt: number;
  likedLocal?: boolean;
}

export interface ProviderCapabilities {
  providerId: ProviderId;
  displayName: string;
  isConnected: boolean;
  canStream: boolean;
  canDownloadOffline: boolean;
  maxQuality: string;
  territoryRestrictions: string[];
  attribution: string;
}

export interface PlaybackSourceResult {
  playable: boolean;
  url: string | null;
  reason?: string;
  attribution: string;
}

export interface SearchResults {
  query: string;
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  isDevelopmentData: boolean;
}

export interface HomeCatalogueSections {
  recentlyPlayed: Track[];
  curatedForDiscovery: Album[];
  featuredCollection: Track[];
  newReleases: Album[];
  hiddenGems: Track[];
  moods: MoodCategory[];
  recommendedArtists: Artist[];
  isDevelopmentData: boolean;
}

export interface MusicProvider {
  readonly id: ProviderId;
  getCapabilities(): ProviderCapabilities;
  searchTracks(query: string): Promise<SearchResults>;
  getTrack(trackId: string): Promise<Track | null>;
  getArtist(artistId: string): Promise<{ artist: Artist; tracks: Track[]; albums: Album[] } | null>;
  getAlbum(albumId: string): Promise<{ album: Album; tracks: Track[] } | null>;
  getPlaybackUrl(trackId: string): Promise<PlaybackSourceResult>;
  getHomeSections(moodFilter?: MoodId | null): Promise<HomeCatalogueSections>;
}

// --- Firestore Domain Models ---

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  onboardingCompleted: boolean;
  onboardingSkipped: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  authProvider: 'google.com' | 'password';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  userId: string;
  favoriteGenres: string[];
  favoriteArtists: string[];
  preferredLanguages: string[];
  hapticsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlaylistRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  trackCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlaylistItemRecord {
  id: string;
  userId: string;
  playlistId: string;
  trackId: string;
  provider: string;
  position: number;
  createdAt?: unknown;
}

export interface ListeningHistoryEntry {
  id: string;
  userId: string;
  trackId: string;
  title: string;
  artistName: string;
  albumId: string;
  provider: string;
  playedAt?: unknown;
}

export interface TrackLikeRecord {
  userId: string;
  trackId: string;
  title: string;
  artistName: string;
  albumId: string;
  provider: string;
  createdAt?: unknown;
}

export interface ArtistFollowRecord {
  userId: string;
  artistId: string;
  artistName: string;
  provider: string;
  createdAt?: unknown;
}

export type DownloadStatus = 'queued' | 'downloading' | 'downloaded' | 'failed';

export interface DownloadRecord {
  id: string;
  userId: string;
  trackId: string;
  title: string;
  artistName: string;
  provider: string;
  status: DownloadStatus;
  bytesStored: number;
  quality: string;
  errorMessage?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
