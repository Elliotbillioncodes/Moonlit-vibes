import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  AlertCircle,
  Edit3,
  FolderPlus,
  HardDrive,
  Heart,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AlbumArtwork } from '@/src/components/ui/AlbumArtwork';
import { formatDuration } from '@/src/components/ui/TrackRow';
import { useHaptics } from '@/src/hooks/useHaptics';
import {
  canBrowserPlayAudioFile,
  getLocalAudioUsageBytes,
  getPreferredLocalStorageMode,
  listLocalTracks,
  localRecordToTrack,
  parseAndSaveLocalTrack,
  reconnectLocalTrackPermission,
  removeLocalTrackFromLibrary,
  setPreferredLocalStorageMode,
  supportsDirectoryPicker,
  supportsFileSystemAccess,
  toggleLocalTrackLikeInDb,
  updateLocalTrackMetadata,
  type LocalImportEntry,
} from '@/src/services/local-music/localMusicDb';
import { formatBytes } from '@/src/services/offline/indexedDbStorage';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';
import type { LocalStorageMode, LocalTrackRecord } from '@/src/types/music';

type DeviceView = 'songs' | 'artists' | 'albums' | 'folders';
type SortBy = 'title' | 'artist' | 'added';

export function LocalMusicLibraryPanel() {
  const { trigger } = useHaptics();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const scrollParentRef = useRef<HTMLDivElement | null>(null);

  const [tracks, setTracks] = useState<LocalTrackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageBytes, setStorageBytes] = useState(0);
  const [storageMode, setStorageMode] = useState<LocalStorageMode | null>(null);
  const [showModeDialog, setShowModeDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<'files' | 'folder' | null>(null);

  const [view, setView] = useState<DeviceView>('songs');
  const [sortBy, setSortBy] = useState<SortBy>('added');
  const [searchQuery, setSearchQuery] = useState('');
  const [scanProgress, setScanProgress] = useState<{ current: number; total: number } | null>(null);
  const [importNotices, setImportNotices] = useState<string[]>([]);
  const [editingTrack, setEditingTrack] = useState<LocalTrackRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editAlbum, setEditAlbum] = useState('');

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const needsReconnectTrackId = usePlayerStore((s) => s.needsReconnectTrackId);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);

  const localLikedTrackIds = usePreferencesStore((s) => s.localLikedTrackIds);
  const setLocalLikedTrackIds = usePreferencesStore((s) => s.setLocalLikedTrackIds);
  const toggleLocalDeviceLike = usePreferencesStore((s) => s.toggleLocalDeviceLike);

  const hasFileAccess = supportsFileSystemAccess();
  const hasDirAccess = supportsDirectoryPicker();

  const reloadLocalLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const [list, bytes, savedMode] = await Promise.all([
        listLocalTracks(),
        getLocalAudioUsageBytes(),
        getPreferredLocalStorageMode(),
      ]);
      setTracks(list);
      setStorageBytes(bytes);
      setStorageMode(savedMode);
      setLocalLikedTrackIds(list.filter((t) => t.likedLocal).map((t) => t.id));
    } finally {
      setLoading(false);
    }
  }, [setLocalLikedTrackIds]);

  useEffect(() => {
    void reloadLocalLibrary();
  }, [reloadLocalLibrary]);

  const processImportEntries = async (entries: LocalImportEntry[], mode: LocalStorageMode) => {
    if (entries.length === 0) return;
    const notices: string[] = [];
    setScanProgress({ current: 0, total: entries.length });

    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const check = canBrowserPlayAudioFile(entry.file);
      if (!check.supported) {
        if (check.reason) notices.push(check.reason);
      } else {
        try {
          await parseAndSaveLocalTrack(entry, mode);
        } catch (err) {
          notices.push(
            `"${entry.file.name}": ${err instanceof Error ? err.message : 'Failed to import.'}`,
          );
        }
      }
      setScanProgress({ current: i + 1, total: entries.length });
    }

    setScanProgress(null);
    setImportNotices(notices.slice(0, 6));
    await reloadLocalLibrary();
    trigger('success');
  };

  const launchFilePicker = async (mode: LocalStorageMode) => {
    if (hasFileAccess) {
      try {
        const picker = (window as unknown as {
          showOpenFilePicker: (opts: unknown) => Promise<FileSystemFileHandle[]>;
        }).showOpenFilePicker;
        const handles = await picker({
          multiple: true,
          types: [
            {
              description: 'Audio files',
              accept: {
                'audio/*': ['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac'],
              },
            },
          ],
        });
        const entries: LocalImportEntry[] = await Promise.all(
          handles.map(async (handle) => ({
            file: await handle.getFile(),
            folderPath: 'Picked Files',
            handle,
          })),
        );
        await processImportEntries(entries, mode);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    fileInputRef.current?.click();
  };

  const launchFolderPicker = async (mode: LocalStorageMode) => {
    if (hasDirAccess) {
      try {
        const dirPicker = (window as unknown as {
          showDirectoryPicker: () => Promise<FileSystemDirectoryHandle>;
        }).showDirectoryPicker;
        const rootDir = await dirPicker();
        const collected: LocalImportEntry[] = [];

        const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
          const iter = (dir as unknown as {
            values: () => AsyncIterable<FileSystemHandle>;
          }).values();
          for await (const handle of iter) {
            if (handle.kind === 'file') {
              const fileHandle = handle as FileSystemFileHandle;
              const file = await fileHandle.getFile();
              collected.push({ file, folderPath: prefix, handle: fileHandle });
            } else if (handle.kind === 'directory') {
              await walk(handle as FileSystemDirectoryHandle, `${prefix}/${handle.name}`);
            }
          }
        };

        await walk(rootDir, rootDir.name);
        await processImportEntries(collected, mode);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    folderInputRef.current?.click();
  };

  const handleRequestAdd = async (kind: 'files' | 'folder') => {
    trigger('selection');
    if (!storageMode) {
      setPendingAction(kind);
      setShowModeDialog(true);
      return;
    }
    if (kind === 'files') {
      await launchFilePicker(storageMode);
    } else {
      await launchFolderPicker(storageMode);
    }
  };

  const handleConfirmMode = async (chosen: LocalStorageMode) => {
    trigger('success');
    const effective: LocalStorageMode = !hasFileAccess && chosen === 'link' ? 'copy' : chosen;
    await setPreferredLocalStorageMode(effective);
    setStorageMode(effective);
    setShowModeDialog(false);

    const action = pendingAction;
    setPendingAction(null);
    if (action === 'files') {
      await launchFilePicker(effective);
    } else if (action === 'folder') {
      await launchFolderPicker(effective);
    }
  };

  const handleFallbackInputFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const mode = storageMode ?? 'copy';
    const entries: LocalImportEntry[] = Array.from(fileList).map((file) => {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
      const folder = rel && rel.includes('/') ? rel.split('/').slice(0, -1).join('/') : 'Device Files';
      return { file, folderPath: folder };
    });
    await processImportEntries(entries, mode);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? tracks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artistName.toLowerCase().includes(q) ||
            t.albumTitle.toLowerCase().includes(q) ||
            t.folderPath.toLowerCase().includes(q),
        )
      : tracks;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'artist') return a.artistName.localeCompare(b.artistName);
      return b.addedAt - a.addedAt;
    });
  }, [tracks, searchQuery, sortBy]);

  const groupedByView = useMemo(() => {
    const groups = new Map<string, LocalTrackRecord[]>();
    for (const t of filteredAndSorted) {
      const key =
        view === 'artists'
          ? t.artistName
          : view === 'albums'
            ? `${t.albumTitle} — ${t.artistName}`
            : t.folderPath;
      const list = groups.get(key) ?? [];
      list.push(t);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filteredAndSorted, view]);

  const rowVirtualizer = useVirtualizer({
    count: filteredAndSorted.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 68,
    overscan: 8,
  });

  const playableQueue = useMemo(
    () => filteredAndSorted.map((rec) => localRecordToTrack(rec)),
    [filteredAndSorted],
  );

  const handlePlayLocal = async (rec: LocalTrackRecord) => {
    trigger('playToggle');
    const track = localRecordToTrack(rec);
    if (currentTrack?.id === track.id) {
      await togglePlayPause();
    } else {
      await playTrack(track, playableQueue);
    }
  };

  const handleReconnect = async (trackId: string) => {
    trigger('selection');
    const granted = await reconnectLocalTrackPermission(trackId);
    if (granted) {
      const target = tracks.find((t) => t.id === trackId);
      if (target) {
        await playTrack(localRecordToTrack(target), playableQueue);
      }
    }
  };

  const handleSaveEdit = async () => {
    if (!editingTrack) return;
    trigger('success');
    await updateLocalTrackMetadata(editingTrack.id, {
      title: editTitle,
      artistName: editArtist,
      albumTitle: editAlbum,
    });
    setEditingTrack(null);
    await reloadLocalLibrary();
  };

  const handleRemove = async (id: string) => {
    trigger('tap');
    await removeLocalTrackFromLibrary(id);
    await reloadLocalLibrary();
  };

  return (
    <div className="space-y-6">
      {/* Privacy & Storage Header */}
      <div className="rounded-2xl bg-[#171629] border border-white/10 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1FA]">
            <Lock className="w-4 h-4 text-[#A78BFA]" />
            <span>Private Local Library · Stays on this device</span>
          </div>
          <p className="text-xs text-[#E9D5FF]/70 max-w-2xl">
            Audio files and ID3 metadata are stored exclusively in this browser and are never uploaded to Firebase, external servers, or AI services.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono tabular-nums text-[#E9D5FF]/60">
            <span>{tracks.length} local tracks</span>
            <span aria-hidden="true">·</span>
            <span>App audio storage: {formatBytes(storageBytes)}</span>
            {storageMode && (
              <>
                <span aria-hidden="true">·</span>
                <span>Mode: {storageMode === 'link' ? 'Link to files' : 'Copy into app'}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleRequestAdd('files')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Add files
          </button>
          <button
            type="button"
            onClick={() => handleRequestAdd('folder')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#090912] border border-white/15 text-[#F4F1FA] text-sm font-medium hover:border-[#A78BFA]/60 transition-colors min-h-[44px]"
          >
            <FolderPlus className="w-4 h-4 text-[#A78BFA]" />
            Add folder
          </button>
          {storageMode && (
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                setShowModeDialog(true);
              }}
              className="px-3 py-2.5 rounded-xl text-xs text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 min-h-[44px]"
            >
              Storage mode
            </button>
          )}
        </div>
      </div>

      {/* Hidden Fallback Inputs for Safari / Firefox / iOS */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac"
        className="hidden"
        onChange={(e) => {
          void handleFallbackInputFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          void handleFallbackInputFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Scanning Progress */}
      {scanProgress && (
        <div className="rounded-xl bg-[#201E38] border border-[#A78BFA]/30 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#F4F1FA]">Scanning local audio metadata…</span>
            <span className="font-mono tabular-nums text-[#A78BFA]">
              {scanProgress.current} / {scanProgress.total}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#090912] overflow-hidden">
            <div
              className="h-full bg-[#A78BFA] transition-all duration-150"
              style={{
                width: `${Math.round((scanProgress.current / Math.max(1, scanProgress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Unsupported Format / Import Notices */}
      {importNotices.length > 0 && (
        <div className="rounded-xl bg-[#171629] border border-amber-400/30 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertCircle className="w-4 h-4" />
              <span>Some files could not be imported</span>
            </div>
            <button
              type="button"
              onClick={() => setImportNotices([])}
              className="text-xs text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
            >
              Dismiss
            </button>
          </div>
          <ul className="space-y-1 text-xs text-[#E9D5FF]/75">
            {importNotices.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Permission Reconnect Prompt */}
      {needsReconnectTrackId && (
        <div className="rounded-xl bg-[#201E38] border border-[#A78BFA]/40 p-4 flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#F4F1FA]">
            Browser permission is needed to read your linked file after a reload.
          </div>
          <button
            type="button"
            onClick={() => handleReconnect(needsReconnectTrackId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A78BFA] text-[#090912] text-xs font-semibold hover:bg-[#E9D5FF] shrink-0 min-h-[40px]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tap to reconnect
          </button>
        </div>
      )}

      {/* Filter, View Switcher & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#171629] border border-white/5 overflow-x-auto">
          {(
            [
              ['songs', 'All songs'],
              ['artists', 'Artists'],
              ['albums', 'Albums'],
              ['folders', 'Folders'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                trigger('selection');
                setView(id);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors min-h-[38px] ${
                view === id ? 'bg-[#A78BFA] text-[#090912]' : 'text-[#E9D5FF]/75 hover:text-[#F4F1FA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-[#E9D5FF]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter local tracks..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#171629] border border-white/10 text-xs text-[#F4F1FA] placeholder:text-[#E9D5FF]/40 focus:outline-none focus:border-[#A78BFA] min-h-[40px]"
            />
          </div>

          <select
            aria-label="Sort local tracks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="px-3 py-2 rounded-xl bg-[#171629] border border-white/10 text-xs text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[40px]"
          >
            <option value="added">Date added</option>
            <option value="title">Title</option>
            <option value="artist">Artist</option>
          </select>
        </div>
      </div>

      {/* Main Content States */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded-xl bg-[#171629] border border-white/5" />
          ))}
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl bg-[#171629]/70 border border-white/10 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#A78BFA]/15 text-[#A78BFA] flex items-center justify-center mx-auto">
            <Music className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-[#F4F1FA]">
            {tracks.length === 0 ? 'No local music added yet' : 'No matching local tracks'}
          </h3>
          <p className="text-xs sm:text-sm text-[#E9D5FF]/65 max-w-md mx-auto">
            {tracks.length === 0
              ? 'Import MP3, M4A, AAC, WAV, OGG, or FLAC files stored on your device. Everything stays private on your device.'
              : 'Try adjusting your filter query.'}
          </p>
          {tracks.length === 0 && (
            <button
              type="button"
              onClick={() => handleRequestAdd('files')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Add music
            </button>
          )}
        </div>
      ) : view === 'songs' ? (
        /* Virtualised List for 1,000+ Tracks */
        <div
          ref={scrollParentRef}
          className="h-[460px] overflow-y-auto pr-1 rounded-2xl border border-white/5 bg-[#090912]/40 p-2"
        >
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualItem) => {
              const rec = filteredAndSorted[virtualItem.index];
              const isCurrent = currentTrack?.id === rec.id;
              const isLiked = localLikedTrackIds.includes(rec.id);

              return (
                <div
                  key={rec.id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualItem.size}px`,
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                  className="py-1"
                >
                  <div
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl border h-full transition-colors ${
                      isCurrent
                        ? 'bg-[#201E38] border-[#A78BFA]/40'
                        : 'bg-[#171629]/75 border-white/5 hover:border-white/15'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handlePlayLocal(rec)}
                      aria-label={isCurrent && isPlaying ? `Pause ${rec.title}` : `Play ${rec.title}`}
                      className="relative shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    >
                      <AlbumArtwork
                        artwork={rec.artwork}
                        coverImageUrl={rec.coverDataUrl}
                        title={rec.title}
                        size="xs"
                        roundedClass="rounded-lg"
                      />
                      <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45">
                        {isCurrent && isPlaying ? (
                          <Pause className="w-3.5 h-3.5 text-[#F4F1FA] fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#F4F1FA] fill-current ml-0.5" />
                        )}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[#F4F1FA] truncate">{rec.title}</p>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-[#E9D5FF]/75 shrink-0">
                          <HardDrive className="w-2.5 h-2.5 text-[#A78BFA]" />
                          On this device
                        </span>
                      </div>
                      <p className="text-xs text-[#E9D5FF]/65 truncate">
                        {rec.artistName} · {rec.albumTitle}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !isLiked;
                          trigger(next ? 'like' : 'unlike');
                          toggleLocalDeviceLike(rec.id, next);
                          await toggleLocalTrackLikeInDb(rec.id, next);
                        }}
                        aria-label={`Like ${rec.title}`}
                        className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg ${
                          isLiked ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/50 hover:text-[#F4F1FA]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          trigger('selection');
                          setEditingTrack(rec);
                          setEditTitle(rec.title);
                          setEditArtist(rec.artistName);
                          setEditAlbum(rec.albumTitle);
                        }}
                        aria-label={`Edit metadata for ${rec.title}`}
                        title="Edit track info (app only)"
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#E9D5FF]/55 hover:text-[#F4F1FA] hover:bg-white/5"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleRemove(rec.id)}
                        aria-label={`Remove ${rec.title} from library`}
                        title="Remove from app library (keeps original file)"
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#E9D5FF]/55 hover:text-rose-300 hover:bg-white/5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <span className="hidden sm:inline-block w-11 text-right text-xs font-mono tabular-nums text-[#E9D5FF]/55">
                        {formatDuration(rec.durationSec)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Grouped Views: Artists, Albums, Folders */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {groupedByView.map(([groupName, groupTracks]) => (
            <div
              key={groupName}
              className="rounded-2xl bg-[#171629] border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#F4F1FA] truncate">{groupName}</h4>
                  <p className="text-xs text-[#E9D5FF]/60 font-mono tabular-nums">
                    {groupTracks.length} track{groupTracks.length === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handlePlayLocal(groupTracks[0])}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A78BFA]/20 text-[#E9D5FF] text-xs font-medium hover:bg-[#A78BFA]/30 min-h-[38px]"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play
                </button>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {groupTracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void handlePlayLocal(t)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#090912]/60 hover:bg-[#090912] text-left text-xs min-h-[40px]"
                  >
                    <span className="truncate text-[#F4F1FA]">{t.title}</span>
                    <span className="font-mono tabular-nums text-[#E9D5FF]/50 shrink-0">
                      {formatDuration(t.durationSec)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Storage Mode Chooser Modal */}
      {showModeDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="max-w-md w-full rounded-2xl bg-[#171629] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#F4F1FA]">Choose Local Storage Mode</h3>
              <button
                type="button"
                onClick={() => {
                  setShowModeDialog(false);
                  setPendingAction(null);
                }}
                aria-label="Close storage mode dialog"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#E9D5FF]/75 leading-relaxed">
              Your local audio files never leave this device. Choose how Moonlit Vibes keeps track of them:
            </p>

            <div className="space-y-3">
              <button
                type="button"
                disabled={!hasFileAccess}
                onClick={() => void handleConfirmMode('link')}
                className="w-full text-left p-4 rounded-xl bg-[#090912] border border-white/10 hover:border-[#A78BFA] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
              >
                <p className="text-sm font-semibold text-[#F4F1FA]">
                  1. Link to files {!hasFileAccess && '(Not supported on this browser)'}
                </p>
                <p className="text-xs text-[#E9D5FF]/65">
                  Saves lightweight file handles without duplicating audio. On future visits, your browser may ask you to tap to reconnect permission.
                </p>
              </button>

              <button
                type="button"
                onClick={() => void handleConfirmMode('copy')}
                className="w-full text-left p-4 rounded-xl bg-[#090912] border border-[#A78BFA]/45 hover:border-[#A78BFA] space-y-1"
              >
                <p className="text-sm font-semibold text-[#F4F1FA]">
                  2. Copy into the app {!hasFileAccess && '(Default for this browser)'}
                </p>
                <p className="text-xs text-[#E9D5FF]/65">
                  {hasFileAccess
                    ? 'Copies audio into in-app IndexedDB storage so tracks keep playing even if the original file moves.'
                    : 'Your browser (such as Safari or Firefox) cannot persist file handles across sessions, so copying into app storage ensures reliable playback.'}
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal (App-only) */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="max-w-md w-full rounded-2xl bg-[#171629] border border-white/15 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#F4F1FA]">Edit Track Details</h3>
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                aria-label="Cancel editing"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#E9D5FF]/65">
              Changes are saved inside Moonlit Vibes only. Your original audio file is never modified.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#E9D5FF]/70 mb-1">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E9D5FF]/70 mb-1">Artist</label>
                <input
                  type="text"
                  value={editArtist}
                  onChange={(e) => setEditArtist(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#E9D5FF]/70 mb-1">Album</label>
                <input
                  type="text"
                  value={editAlbum}
                  onChange={(e) => setEditAlbum(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTrack(null)}
                className="px-4 py-2.5 rounded-xl bg-white/5 text-xs font-medium text-[#E9D5FF]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEdit()}
                className="px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-xs font-semibold hover:bg-[#E9D5FF]"
              >
                Save locally
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
