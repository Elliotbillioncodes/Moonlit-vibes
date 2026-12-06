import type { DownloadRecord, DownloadStatus } from '@/src/types/music';

/**
 * In-app offline storage shell backed by IndexedDB.
 * Stores opaque encrypted/binary track chunks strictly inside Moonlit Vibes's app storage.
 * Never exposes raw audio URLs or "Save MP3 to device" functionality.
 */

const DB_NAME = 'moonlit_vibes_offline_v1';
const DB_VERSION = 1;
const TRACK_METADATA_STORE = 'download_records';
const TRACK_BLOBS_STORE = 'opaque_audio_chunks';

export interface OfflineStorageUsage {
  usedBytes: number;
  quotaBytes: number;
  cachedTrackCount: number;
  totalRecordCount: number;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(TRACK_METADATA_STORE)) {
        const store = db.createObjectStore(TRACK_METADATA_STORE, { keyPath: 'id' });
        store.createIndex('userId', 'userId', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(TRACK_BLOBS_STORE)) {
        db.createObjectStore(TRACK_BLOBS_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open offline storage.'));
  });
}

export async function getLocalDownloadRecords(userId: string): Promise<DownloadRecord[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(TRACK_METADATA_STORE, 'readonly');
      const store = tx.objectStore(TRACK_METADATA_STORE);
      const index = store.index('userId');
      const req = index.getAll(userId);
      req.onsuccess = () => resolve((req.result as DownloadRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function putLocalDownloadRecord(record: DownloadRecord): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TRACK_METADATA_STORE, 'readwrite');
    tx.objectStore(TRACK_METADATA_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateLocalDownloadStatus(
  id: string,
  status: DownloadStatus,
  bytesStored = 0,
  errorMessage?: string,
): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(TRACK_METADATA_STORE, 'readwrite');
    const store = tx.objectStore(TRACK_METADATA_STORE);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as DownloadRecord | undefined;
      if (!existing) {
        resolve();
        return;
      }
      store.put({
        ...existing,
        status,
        bytesStored,
        errorMessage,
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteLocalDownload(id: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([TRACK_METADATA_STORE, TRACK_BLOBS_STORE], 'readwrite');
    tx.objectStore(TRACK_METADATA_STORE).delete(id);
    tx.objectStore(TRACK_BLOBS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineStorageUsage(userId: string): Promise<OfflineStorageUsage> {
  const records = await getLocalDownloadRecords(userId);
  const downloaded = records.filter((r) => r.status === 'downloaded');
  const appBytes = downloaded.reduce((sum, item) => sum + (item.bytesStored || 0), 0);

  let usedBytes = appBytes;
  let quotaBytes = 512 * 1024 * 1024; // Fallback 512 MB estimate when StorageManager is unavailable

  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      usedBytes = appBytes > 0 ? appBytes : estimate.usage ?? 0;
      quotaBytes = estimate.quota ?? quotaBytes;
    } catch {
      // Keep fallback estimate
    }
  }

  return {
    usedBytes,
    quotaBytes,
    cachedTrackCount: downloaded.length,
    totalRecordCount: records.length,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
