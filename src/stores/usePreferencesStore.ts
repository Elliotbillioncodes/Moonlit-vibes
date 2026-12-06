import { create } from 'zustand';
import type { UserPreferences } from '@/src/types/music';

interface PreferencesState {
  hapticsEnabled: boolean;
  favoriteGenres: string[];
  favoriteArtists: string[];
  preferredLanguages: string[];
  likedTrackIds: string[];
  localLikedTrackIds: string[];
  setPreferences: (prefs: UserPreferences | null) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setLikedTrackIds: (ids: string[]) => void;
  setLocalLikedTrackIds: (ids: string[]) => void;
  toggleLocalLike: (trackId: string, liked: boolean) => void;
  toggleLocalDeviceLike: (trackId: string, liked: boolean) => void;
  resetPreferences: () => void;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  hapticsEnabled: true,
  favoriteGenres: [],
  favoriteArtists: [],
  preferredLanguages: [],
  likedTrackIds: [],
  localLikedTrackIds: [],

  setPreferences: (prefs) =>
    set({
      hapticsEnabled: prefs?.hapticsEnabled ?? true,
      favoriteGenres: prefs?.favoriteGenres ?? [],
      favoriteArtists: prefs?.favoriteArtists ?? [],
      preferredLanguages: prefs?.preferredLanguages ?? [],
    }),

  setHapticsEnabled: (enabled) => set({ hapticsEnabled: enabled }),

  setLikedTrackIds: (ids) => set({ likedTrackIds: ids }),

  setLocalLikedTrackIds: (ids) => set({ localLikedTrackIds: ids }),

  toggleLocalLike: (trackId, liked) =>
    set((state) => ({
      likedTrackIds: liked
        ? Array.from(new Set([...state.likedTrackIds, trackId]))
        : state.likedTrackIds.filter((id) => id !== trackId),
    })),

  toggleLocalDeviceLike: (trackId, liked) =>
    set((state) => ({
      localLikedTrackIds: liked
        ? Array.from(new Set([...state.localLikedTrackIds, trackId]))
        : state.localLikedTrackIds.filter((id) => id !== trackId),
    })),

  resetPreferences: () =>
    set({
      hapticsEnabled: true,
      favoriteGenres: [],
      favoriteArtists: [],
      preferredLanguages: [],
      likedTrackIds: [],
    }),
}));
