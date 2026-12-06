# Moonlit Vibes — Phase 1 Security Specification & Red Team Spec

## 1. Data Invariants
1. **Strict Ownership**: Every user-scoped document (`users`, `users/*/private`, `userPreferences`, `playlists`, `playlists/*/items`, `users/*/listeningHistory`, `users/*/trackLikes`, `users/*/artistFollows`, `users/*/downloads`) belongs exclusively to `request.auth.uid`. No user may read, list, create, update, or delete another user's records.
2. **PII Isolation**: Email and auth provider metadata live solely in `/users/{userId}/private/{docId}` (never in `/users/{userId}`), accessible only by `isOwner(userId)`.
3. **No Client Catalogue or Admin Writes**: `/tracks`, `/artists`, and `/albums` deny all client-side `create`, `update`, and `delete` operations (`if false`). No `isAdmin` client elevation exists.
4. **Master Gate & Subcollection Sync**: Subcollections under `/users/{userId}/...` verify parent user existence via `exists(/databases/$(database)/documents/users/$(userId))`, and `/playlists/{playlistId}/items/{itemId}` verifies playlist ownership via `get(/databases/$(database)/documents/playlists/$(playlistId)).data.userId == request.auth.uid`.
5. **Temporal & Schema Integrity**: Every write passes a `isValid*()` blueprint enforcing exact required/allowed keys (`hasAll` + `hasOnly`), bounded strings/arrays, valid ID regexes (`^[a-zA-Z0-9_\-]+$`), immutable `userId`/`createdAt`, and server `request.time` timestamps.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Profile Create**: Creating `/users/victimUid` while authenticated as `attackerUid` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Preferences**: Updating `/userPreferences/attackerUid` with `{ ..., isPremium: true }` or `{ ..., role: "admin" }` -> `PERMISSION_DENIED`.
3. **Email Spoofing / Unverified Token Write**: Authenticated user with `email_verified: false` attempting to create `/userPreferences/attackerUid` -> `PERMISSION_DENIED`.
4. **PII Blanket Read Attempt**: Authenticated user A reading `/users/userB/private/profile` -> `PERMISSION_DENIED`.
5. **Query Scraping (`list` without owner filter)**: Client running `collectionGroup` or `list` on `/playlists` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
6. **ID Poisoning (1.5KB Document ID)**: Creating `/playlists/<1500-char-id>` or `/users/uid/trackLikes/bad$id` -> `PERMISSION_DENIED`.
7. **Unbounded Array / Denial-of-Wallet**: Writing `favoriteGenres` with 50 items or 500KB strings into `/userPreferences/uid` -> `PERMISSION_DENIED`.
8. **Type Poisoning on Whitelisted Update Key**: Updating `/playlists/p1` with `{ title: 12345, updatedAt: request.time }` -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Creating `/playlists/p1` with a backdated client timestamp `createdAt: Timestamp(2020-01-01)` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `/playlists/p1` to reassign `userId` to another user -> `PERMISSION_DENIED`.
11. **Orphaned Subcollection Write**: Creating `/playlists/nonexistent/items/item1` -> `PERMISSION_DENIED`.
12. **Client Catalogue Tampering**: Authenticated user attempting to write a track directly to `/tracks/fakeTrack` -> `PERMISSION_DENIED`.
