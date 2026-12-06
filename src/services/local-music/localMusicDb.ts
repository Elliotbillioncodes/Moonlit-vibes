import { parseBlob } from 'music-metadata';
import type { ArtworkSpec, LocalStorageMode, LocalTrackRecord, Track } from '@/src/types/music';

/**
 * LOCAL DEVICE MUSIC STORAGE & METADATA SERVICE
 * Strictly local-only (IndexedDB). Never uploads audio files, file handles,
 * cover art, or local track metadata to Firebase, any server, or any AI service.
 */

const LOCAL_DB_NAME = 'moonlit_vibes_local_music_v1';
const LOCAL_DB_VERSION = 1;
const STORE_TRACKS = 'local_tracks';
const STORE_HANDLES = 'local_handles';
const STORE_BLOBS = 'local_blobs';
const STORE_SETTINGS = 'local_settings';

const ACCEPTED_EXTENSIONS = new Set(['mp3', 'm4a', 'aac', 'wav', 'ogg', 'flac']);

const EXT_TO_MIME: Record<string, string[]> = {
  mp3: ['audio/mpeg', 'audio/mp3'],
  m4a: ['audio/mp4', 'audio/x-m4a', 'audio/aac'],
  aac: ['audio/aac', 'audio/mp4'],
  wav: ['audio/wav', 'audio/wave', 'audio/x-wav'],
  ogg: ['audio/ogg', 'audio/opus'],
  flac: ['audio/flac', 'audio/x-flac'],
};

const MOONLIT_MOTIFS: ArtworkSpec['motif'][] = ['lunar', 'waves', 'prism', 'eclipse', 'orb', 'horizon'];

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function generateLocalPlaceholderArtwork(seedSource: string): ArtworkSpec {
  const h = hashSeed(seedSource);
  const palettes = [
    { primaryHex: '#2A1F4D', secondaryHex: '#0F0D1D', accentHex: '#A78BFA' },
    { primaryHex: '#351D4A', secondaryHex: '#120C1F', accentHex: '#C084FC' },
    { primaryHex: '#1B2547', secondaryHex: '#0A0D1C', accentHex: '#818CF8' },
    { primaryHex: '#251D3D', secondaryHex: '#0D0B18', accentHex: '#E9D5FF' },
  ];
  const palette = palettes[h % palettes.length];
  return {
    seed: `local-${h}`,
    ...palette,
    motif: MOONLIT_MOTIFS[h % MOONLIT_MOTIFS.length],
  };
}

export function supportsFileSystemAccess(): boolean {
  return (
    typeof window !== 'undefined' &&
    'showOpenFilePicker' in window &&
    typeof (window as unknown as { showOpenFilePicker?: unknown }).showOpenFilePicker === 'function'
  );
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    'showDirectoryPicker' in window &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

export function canBrowserPlayAudioFile(file: File): { supported: boolean; reason?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ACCEPTED_EXTENSIONS.has(ext)) {
    return {
      supported: false,
      reason: `"${file.name}": This format isn't supported by Moonlit Vibes (accepted: mp3, m4a, aac, wav, ogg, flac).`,
    };
  }

  if (typeof document === 'undefined') {
    return { supported: true };
  }

  const probe = document.createElement('audio');
  const candidates = [file.type, ...(EXT_TO_MIME[ext] ?? [])].filter(Boolean);
  const canPlay = candidates.some((mime) => {
    const result = probe.canPlayType(mime);
    return result === 'probably' || result === 'maybe';
  });

  if (!canPlay) {
    return {
      supported: false,
      reason: `"${file.name}": This format isn't supported by your browser.`,
    };
  }

  return { supported: true };
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const req = indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open local music store.'));
  });
}

export async function getPreferredLocalStorageMode(): Promise<LocalStorageMode | null> {
  try {
    const db = await openLocalDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get('storageMode');
      req.onsuccess = () => resolve((req.result?.value as LocalStorageMode | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setPreferredLocalStorageMode(mode: LocalStorageMode): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    tx.objectStore(STORE_SETTINGS).put({ key: 'storageMode', value: mode });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listLocalTracks(): Promise<LocalTrackRecord[]> {
  try {
    const db = await openLocalDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).getAll();
      req.onsuccess = () => resolve((req.result as LocalTrackRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getLocalAudioUsageBytes(): Promise<number> {
  try {
    const db = await openLocalDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).getAll();
      req.onsuccess = () => {
        const items = (req.result as Array<{ bytes?: number }> | undefined) ?? [];
        resolve(items.reduce((sum, item) => sum + (item.bytes ?? 0), 0));
      };
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

async function uint8ArrayToDataUrl(bytes: Uint8Array, mime: string): Promise<string | undefined> {
  try {
    const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: mime || 'image/jpeg',
    });
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

async function probeDurationFallback(file: File): Promise<number> {
  if (typeof window === 'undefined') return 0;
  return await new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    const done = (val: number) => {
      URL.revokeObjectURL(url);
      resolve(val);
    };
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      done(Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0);
    };
    probe.onerror = () => done(0);
    probe.src = url;
  });
}

export interface LocalImportEntry {
  file: File;
  folderPath: string;
  handle?: FileSystemFileHandle;
}

export async function parseAndSaveLocalTrack(
  entry: LocalImportEntry,
  mode: LocalStorageMode,
): Promise<LocalTrackRecord> {
  const { file, folderPath, handle } = entry;
  const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Untitled Track';

  let title = baseName;
  let artistName = 'Unknown Artist';
  let albumTitle = 'Unknown Album';
  let year: number | undefined;
  let trackNumber: number | undefined;
  let durationSec = 0;
  let coverDataUrl: string | undefined;

  try {
    const parsed = await parseBlob(file, { duration: true, skipCovers: false });
    if (parsed.common.title?.trim()) title = parsed.common.title.trim();
    if (parsed.common.artist?.trim()) artistName = parsed.common.artist.trim();
    if (parsed.common.album?.trim()) albumTitle = parsed.common.album.trim();
    if (parsed.common.year) year = parsed.common.year;
    if (parsed.common.trackNumber) trackNumber = parsed.common.trackNumber;
    if (parsed.format.duration && Number.isFinite(parsed.format.duration)) {
      durationSec = Math.round(parsed.format.duration);
    }
    const picture = parsed.common.picture?.[0];
    if (picture?.data) {
      coverDataUrl = await uint8ArrayToDataUrl(picture.data, picture.format);
    }
  } catch {
    // Gracefully fall back to filename & Unknown Artist/Album
  }

  if (durationSec <= 0) {
    durationSec = await probeDurationFallback(file);
  }

  const id = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const effectiveMode: LocalStorageMode = mode === 'link' && handle ? 'link' : 'copy';

  const record: LocalTrackRecord = {
    id,
    type: 'local',
    title: title.slice(0, 160),
    artistName: artistName.slice(0, 120),
    albumTitle: albumTitle.slice(0, 160),
    year,
    trackNumber,
    durationSec,
    folderPath: folderPath || 'Device Files',
    fileName: file.name,
    mimeType: file.type || 'audio/mpeg',
    fileSize: file.size,
    storageMode: effectiveMode,
    coverDataUrl,
    artwork: generateLocalPlaceholderArtwork(`${artistName}-${albumTitle}-${title}`),
    addedAt: Date.now(),
    likedLocal: false,
  };

  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const stores = [STORE_TRACKS, effectiveMode === 'link' ? STORE_HANDLES : STORE_BLOBS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(STORE_TRACKS).put(record);
    if (effectiveMode === 'link' && handle) {
      tx.objectStore(STORE_HANDLES).put({ id, handle });
    } else {
      tx.objectStore(STORE_BLOBS).put({ id, blob: file, bytes: file.size });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return record;
}

export async function updateLocalTrackMetadata(
  id: string,
  updates: { title: string; artistName: string; albumTitle: string },
): Promise<LocalTrackRecord | null> {
  const db = await openLocalDb();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.get(id);
    let updated: LocalTrackRecord | null = null;
    req.onsuccess = () => {
      const existing = req.result as LocalTrackRecord | undefined;
      if (!existing) return;
      updated = {
        ...existing,
        title: updates.title.trim().slice(0, 160) || existing.title,
        artistName: updates.artistName.trim().slice(0, 120) || 'Unknown Artist',
        albumTitle: updates.albumTitle.trim().slice(0, 160) || 'Unknown Album',
      };
      store.put(updated);
    };
    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error);
  });
}

export async function toggleLocalTrackLikeInDb(id: string, liked: boolean): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as LocalTrackRecord | undefined;
      if (!existing) return;
      store.put({ ...existing, likedLocal: liked });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeLocalTrackFromLibrary(id: string): Promise<void> {
  const db = await openLocalDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_TRACKS, STORE_HANDLES, STORE_BLOBS], 'readwrite');
    tx.objectStore(STORE_TRACKS).delete(id);
    tx.objectStore(STORE_HANDLES).delete(id);
    tx.objectStore(STORE_BLOBS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface LocalPlaybackResolution {
  ok: boolean;
  objectUrl?: string;
  needsPermission?: boolean;
  reason?: string;
}

interface HandlePermissionCapable extends FileSystemFileHandle {
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

export async function resolveLocalPlaybackObjectUrl(
  trackId: string,
): Promise<LocalPlaybackResolution> {
  try {
    const db = await openLocalDb();

    const track = await new Promise<LocalTrackRecord | undefined>((resolve) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const req = tx.objectStore(STORE_TRACKS).get(trackId);
      req.onsuccess = () => resolve(req.result as LocalTrackRecord | undefined);
      req.onerror = () => resolve(undefined);
    });

    if (!track) {
      return { ok: false, reason: 'File not on this device.' };
    }

    if (track.storageMode === 'copy') {
      const blobRecord = await new Promise<{ blob: Blob } | undefined>((resolve) => {
        const tx = db.transaction(STORE_BLOBS, 'readonly');
        const req = tx.objectStore(STORE_BLOBS).get(trackId);
        req.onsuccess = () => resolve(req.result as { blob: Blob } | undefined);
        req.onerror = () => resolve(undefined);
      });

      if (!blobRecord?.blob) {
        return { ok: false, reason: 'Local audio copy was removed or is missing on this device.' };
      }
      return { ok: true, objectUrl: URL.createObjectURL(blobRecord.blob) };
    }

    // Linked mode: retrieve FileSystemFileHandle
    const handleRecord = await new Promise<{ handle: HandlePermissionCapable } | undefined>(
      (resolve) => {
        const tx = db.transaction(STORE_HANDLES, 'readonly');
        const req = tx.objectStore(STORE_HANDLES).get(trackId);
        req.onsuccess = () => resolve(req.result as { handle: HandlePermissionCapable } | undefined);
        req.onerror = () => resolve(undefined);
      },
    );

    if (!handleRecord?.handle) {
      return { ok: false, reason: 'File link not found on this device.' };
    }

    if (handleRecord.handle.queryPermission) {
      const perm = await handleRecord.handle.queryPermission({ mode: 'read' });
      if (perm !== 'granted') {
        return {
          ok: false,
          needsPermission: true,
          reason: 'Browser permission needed to read this linked file. Tap to reconnect.',
        };
      }
    }

    const file = await handleRecord.handle.getFile();
    return { ok: true, objectUrl: URL.createObjectURL(file) };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Unable to access local audio file.',
    };
  }
}

export async function reconnectLocalTrackPermission(trackId: string): Promise<boolean> {
  try {
    const db = await openLocalDb();
    const handleRecord = await new Promise<{ handle: HandlePermissionCapable } | undefined>(
      (resolve) => {
        const tx = db.transaction(STORE_HANDLES, 'readonly');
        const req = tx.objectStore(STORE_HANDLES).get(trackId);
        req.onsuccess = () => resolve(req.result as { handle: HandlePermissionCapable } | undefined);
        req.onerror = () => resolve(undefined);
      },
    );

    if (!handleRecord?.handle?.requestPermission) return false;
    const perm = await handleRecord.handle.requestPermission({ mode: 'read' });
    return perm === 'granted';
  } catch {
    return false;
  }
}

export function localRecordToTrack(rec: LocalTrackRecord): Track {
  return {
    id: rec.id,
    trackType: 'local',
    isLocal: true,
    title: rec.title,
    artistId: `local_artist_${rec.artistName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    artistName: rec.artistName,
    albumId: `local_album_${rec.albumTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    albumTitle: rec.albumTitle,
    durationSec: rec.durationSec,
    genre: 'Local File',
    moods: [],
    language: 'Local',
    releaseYear: rec.year ?? new Date(rec.addedAt).getFullYear(),
    artwork: rec.artwork,
    coverDataUrl: rec.coverDataUrl,
    folderPath: rec.folderPath,
    storageMode: rec.storageMode,
    provider: 'local-device',
    attribution: 'On this device · Stored locally only',
    isDevelopmentData: false,
  };
}
