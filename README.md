# Moonlit Vibes — Phase 1

A free, atmospheric, dark-first music streaming and discovery web application built with React, TypeScript, Tailwind CSS, Framer Motion, Zustand, TanStack Query, and Firebase (Auth + Cloud Firestore).

## Included in Phase 1
- **Authentication & Onboarding**: Google Sign-In, Email/Password sign-up/login, email verification gate, password reset, persistent sessions, and skippable taste onboarding saved to Cloud Firestore.
- **Music Provider Layer** (`/src/services/music-providers`):
  - `DevFixtureProvider` (metadata-only sample catalogue in `/src/dev-fixtures`, clearly labelled *Development data* with zero fabricated streams).
  - `LicensedProviderSkeleton` (unconnected Phase 2 adapter for Jamendo / Audius).
- **Persistent Player, Haptics & Fluid Album Transitions**:
  - Single persistent `HTMLAudioElement` in `usePlayerStore` with Media Session API support.
  - Framer Motion shared-element (`layoutId`) spring transitions from discovery grids into album views.
  - Web Vibration API haptic service (`/src/services/haptics.ts`) with a Profile toggle persisted to Firestore.
- **Sleep & Listening Timer**:
  - Timestamp-based (`endsAt`) sleep timer with 15/30/45/60/90m presets, custom duration, "End of current track", "After N tracks", fade-out volume restoration, gentle volume mode, timed queue, and "Play this song X times" (1–50).
- **Local Device Music (Private)**:
  - Play local audio files (`mp3`, `m4a`, `aac`, `wav`, `ogg`, `flac`) via File System Access API (`showOpenFilePicker` / `showDirectoryPicker`) or `<input type="file">` fallback.
  - Browser ID3 metadata + cover art parsing (`music-metadata`), virtualised 1,000+ track list (`@tanstack/react-virtual`), and strict device-only privacy (never uploaded to Firebase or external servers).
- **Offline Downloads Shell**:
  - IndexedDB storage service (`/src/services/offline/indexedDbStorage.ts`) with storage quota bar and `queued | downloading | downloaded | failed` state model, gated behind `provider.getCapabilities().canDownloadOffline`.

## Scripts
- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Production build
- `npm run lint` — TypeScript typecheck
- `npx tsx --test src/stores/__tests__/sleepTimerLogic.test.ts` — Run Sleep Timer unit tests
- `npx eslint firestore.rules` — Audit Firestore security rules
