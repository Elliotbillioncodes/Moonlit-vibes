import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './config';
import { handleFirestoreError, OperationType } from './errors';
import type {
  ArtistFollowRecord,
  DownloadRecord,
  ListeningHistoryEntry,
  PlaylistRecord,
  Track,
  TrackLikeRecord,
  UserPreferences,
  UserProfile,
} from '@/src/types/music';

const sanitizeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'item';

const sanitizeString = (raw: string, maxLen: number): string =>
  raw.trim().slice(0, maxLen);

const sanitizeList = (items: string[], maxItems: number, maxItemLen: number): string[] =>
  items
    .map((item) => sanitizeString(item, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);

export async function ensureUserDocuments(firebaseUser: FirebaseUser): Promise<UserProfile | null> {
  if (!firebaseUser.emailVerified) {
    return null;
  }

  const uid = sanitizeId(firebaseUser.uid);
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/profile`;

  const rawEmail = sanitizeString(firebaseUser.email || '', 254);
  const safeEmail = rawEmail.length >= 3 ? rawEmail : 'unknown@moonlit.local';
  const authProvider = firebaseUser.providerData.some((p) => p.providerId === 'google.com')
    ? 'google.com'
    : 'password';
  const rawName =
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split('@')[0]?.trim() ||
    'Listener';
  const displayName = sanitizeString(rawName, 80) || 'Listener';

  try {
    const userRef = doc(db, 'users', uid);
    const privateRef = doc(db, 'users', uid, 'private', 'profile');
    const prefsRef = doc(db, 'userPreferences', uid);

    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const [privateSnap, prefsSnap] = await Promise.all([
        getDoc(privateRef),
        getDoc(prefsRef),
      ]);
      if (!privateSnap.exists() || !prefsSnap.exists()) {
        const repairBatch = writeBatch(db);
        if (!privateSnap.exists()) {
          repairBatch.set(privateRef, {
            uid,
            email: safeEmail,
            authProvider,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!prefsSnap.exists()) {
          repairBatch.set(prefsRef, {
            userId: uid,
            favoriteGenres: [],
            favoriteArtists: [],
            preferredLanguages: [],
            hapticsEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await repairBatch.commit();
      }
      return snap.data() as UserProfile;
    }

    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      uid,
      displayName,
      onboardingCompleted: false,
      onboardingSkipped: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const cleanPhoto = firebaseUser.photoURL ? sanitizeString(firebaseUser.photoURL, 512) : '';
    if (cleanPhoto) {
      userPayload.photoURL = cleanPhoto;
    }

    batch.set(userRef, userPayload);
    batch.set(privateRef, {
      uid,
      email: safeEmail,
      authProvider,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(prefsRef, {
      userId: uid,
      favoriteGenres: [],
      favoriteArtists: [],
      preferredLanguages: [],
      hapticsEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    const createdSnap = await getDoc(userRef);
    return createdSnap.exists() ? (createdSnap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} / ${privatePath}`);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserPreferences(uid: string): Promise<UserPreferences | null> {
  const safeUid = sanitizeId(uid);
  const path = `userPreferences/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'userPreferences', safeUid));
    return snap.exists() ? (snap.data() as UserPreferences) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveOnboardingPreferences(
  uid: string,
  payload: {
    favoriteGenres: string[];
    favoriteArtists: string[];
    preferredLanguages: string[];
    hapticsEnabled?: boolean;
  },
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const prefsPath = `userPreferences/${safeUid}`;

  const cleanGenres = sanitizeList(payload.favoriteGenres, 14, 40);
  const cleanArtists = sanitizeList(payload.favoriteArtists, 20, 80);
  const cleanLangs = sanitizeList(payload.preferredLanguages, 10, 40);

  try {
    const prefsRef = doc(db, 'userPreferences', safeUid);
    const prefsSnap = await getDoc(prefsRef);

    const batch = writeBatch(db);
    if (prefsSnap.exists()) {
      batch.update(prefsRef, {
        favoriteGenres: cleanGenres,
        favoriteArtists: cleanArtists,
        preferredLanguages: cleanLangs,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(prefsRef, {
        userId: safeUid,
        favoriteGenres: cleanGenres,
        favoriteArtists: cleanArtists,
        preferredLanguages: cleanLangs,
        hapticsEnabled: payload.hapticsEnabled ?? true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'users', safeUid), {
      onboardingCompleted: true,
      onboardingSkipped: false,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prefsPath);
  }
}

export async function skipOnboarding(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      onboardingCompleted: false,
      onboardingSkipped: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateHapticsPreference(uid: string, hapticsEnabled: boolean): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `userPreferences/${safeUid}`;
  try {
    const prefsRef = doc(db, 'userPreferences', safeUid);
    const snap = await getDoc(prefsRef);
    if (snap.exists()) {
      await updateDoc(prefsRef, {
        hapticsEnabled: Boolean(hapticsEnabled),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(prefsRef, {
        userId: safeUid,
        favoriteGenres: [],
        favoriteArtists: [],
        preferredLanguages: [],
        hapticsEnabled: Boolean(hapticsEnabled),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserDisplayName(uid: string, displayName: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const cleanName = sanitizeString(displayName, 80);
  if (!cleanName) return;

  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function getTimestampMillis(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function listTrackLikes(uid: string, pageSize = 50): Promise<TrackLikeRecord[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/trackLikes`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'trackLikes'),
      where('userId', '==', safeUid),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as TrackLikeRecord)
      .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleTrackLikeInFirestore(
  uid: string,
  track: Track,
  currentlyLiked: boolean,
): Promise<boolean> {
  const safeUid = sanitizeId(uid);
  const safeTrackId = sanitizeId(track.id);
  const path = `users/${safeUid}/trackLikes/${safeTrackId}`;

  try {
    const ref = doc(db, 'users', safeUid, 'trackLikes', safeTrackId);
    if (currentlyLiked) {
      await deleteDoc(ref);
      return false;
    }

    await setDoc(ref, {
      userId: safeUid,
      trackId: safeTrackId,
      title: sanitizeString(track.title, 160),
      artistName: sanitizeString(track.artistName, 120),
      albumId: sanitizeId(track.albumId),
      provider: sanitizeString(track.provider, 40),
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listArtistFollows(uid: string, pageSize = 50): Promise<ArtistFollowRecord[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/artistFollows`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'artistFollows'),
      where('userId', '==', safeUid),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ArtistFollowRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listUserPlaylists(uid: string, pageSize = 25): Promise<PlaylistRecord[]> {
  const safeUid = sanitizeId(uid);
  const path = 'playlists';
  try {
    const q = query(
      collection(db, 'playlists'),
      where('userId', '==', safeUid),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlaylistRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listDownloadRecords(uid: string, pageSize = 50): Promise<DownloadRecord[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/downloads`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'downloads'),
      where('userId', '==', safeUid),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DownloadRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listListeningHistory(
  uid: string,
  pageSize = 30,
): Promise<ListeningHistoryEntry[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/listeningHistory`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'listeningHistory'),
      where('userId', '==', safeUid),
      limit(pageSize),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ListeningHistoryEntry)
      .sort((a, b) => getTimestampMillis(b.playedAt) - getTimestampMillis(a.playedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
