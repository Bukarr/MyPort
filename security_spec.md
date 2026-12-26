# Firestore Security Specification (`security_spec.md`)

## Data Invariants
1. **Admin Authority:** Only a Google-authenticated user with `email_verified == true` and email matching `sahdheeq1001@gmail.com` (case-insensitive) OR an existing UID document in `/admins/{uid}` may create, update, delete, or read unpublished draft records.
2. **Draft Confidentiality:** Unauthenticated visitors can only `get` or `list` documents in `designs`, `certificates`, `projects`, `journal`, and `media` where `published == true`.
3. **Public Singletons:** Only `settings/displayPicture`, `settings/profileContent`, `settings/customCv`, and `cvChunks/cv_chunk_*` are publicly readable via single-document `get`. `allow list` on `settings`, `cvChunks`, and `admins` is admin-only.
4. **No Shadow Fields:** Every create and update enforces strict `hasAll` / `hasOnly` key allowlists matching `firebase-blueprint.json`.
5. **Path ID Hardening:** Every single-document `get`, `create`, `update`, and `delete` enforces `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).
6. **Temporal Integrity:** `serverCreatedAt == request.time` on create (immutable on update) and `serverUpdatedAt == request.time` on create/update.
7. **Payload Bounds:** All strings and arrays have strict `.size()` limits to stay comfortably below Firestore's 1 MiB document ceiling.

## Dirty Dozen Adversarial Payloads
1. **Unverified Admin Email Spoof:** `auth = { email: 'sahdheeq1001@gmail.com', email_verified: false }` trying to write `designs/d1` → `PERMISSION_DENIED`.
2. **Non-Admin Authenticated Write:** `auth = { email: 'stranger@gmail.com', email_verified: true }` trying to update `settings/profileContent` → `PERMISSION_DENIED`.
3. **Self-Assigned Admin:** Non-admin trying to create `/admins/{myUid}` → `PERMISSION_DENIED`.
4. **Draft Leak via Direct Get:** Unauthenticated user reading `journal/draft-1` (`published: false`) → `PERMISSION_DENIED`.
5. **Draft Leak via Unfiltered List:** Unauthenticated user running `list` on `projects` without `where('published', '==', true)` → `PERMISSION_DENIED`.
6. **Shadow Field Injection:** Admin writing `designs/d1` with extra key `isAdmin: true` → `PERMISSION_DENIED`.
7. **ID Poisoning:** Admin creating `designs/` with a 200-char or slash/space ID → `PERMISSION_DENIED`.
8. **Value Poisoning (Oversized Image):** Admin writing `media/m1` with `dataUrl.size() > 750000` → `PERMISSION_DENIED`.
9. **Spoofed Server Timestamp:** Admin writing `journal/j1` with client-chosen `serverUpdatedAt` instead of `request.time` → `PERMISSION_DENIED`.
10. **Immutable Creation Timestamp Mutation:** Admin updating `designs/d1` while changing `serverCreatedAt` → `PERMISSION_DENIED`.
11. **Unbounded Array Attack:** Admin writing `projects/p1` with `technologies` length `> 30` or `images` length `> 12` → `PERMISSION_DENIED`.
12. **Arbitrary Settings Listing:** Unauthenticated user calling `list` on `settings` or `cvChunks` → `PERMISSION_DENIED`.
