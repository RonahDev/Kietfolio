# Business Logic Audit — Stage A

## Feature map

- **Portfolio:** profile/skills/experience/projects are primarily local data; project/contact/guestbook APIs also exist.
- **Cinema:** frontend discovery/player and external providers; backend has Movie/Episode/Season/Genre/Category/Banner/FeaturedMovie models, admin CRUD, sync and public read routes.
- **Music:** external catalog search, imported audio, playlists, favorites and playback are frontend features. IndexedDB stores imported blobs and user library. No PostgreSQL persistence, backend ownership checks, or admin music CRUD was found.
- **Admin:** dashboard, movies/episodes, taxonomies, users/roles, analytics/revenue, reports, logs, system settings and movie sync routes are present.
- **Payment:** contribution and VIP payment routes; authenticated VIP checkout, public contribution checkout, callback/IPN and recent-contribution reads.

## Findings requiring Stage B verification/fixes

| ID | Priority | Finding |
|---|---|---|
| B-01 | Critical | Invalid VNPay signatures can trigger failed-status update (see S-01). Add a regression test before changing logic. |
| B-02 | Critical | Paid VIP order update and entitlement grant are not atomic; failure/replay can leave inconsistent state (S-02). |
| B-03 | High | IPN controller acknowledges any `isValid` callback with `RspCode=00`, even when business result is unsuccessful (e.g. order missing or amount mismatch returns valid checksum plus `isSuccess=false`). Provider acknowledgement/business state should be reviewed. |
| B-04 | High | Payment order IDs use timestamp plus a random 0–999 suffix; collision is possible under bursts, and database constraints are the last guard. No observed idempotency requirement is enforced by payment route. |
| B-05 | Medium | Unknown VIP plan falls back to monthly price rather than rejecting invalid plan; this silently changes the requested transaction semantics. |
| B-06 | Medium | Playlist/library data is local to browser IndexedDB and memory fallback. Cross-device/account sync and admin management do not exist in inspected backend. Confirm this is intended before any product changes. |
| B-07 | Medium | Public registration and login tests use static email data; backend test failed on duplicate email in current environment, showing test isolation is insufficient. |
| B-08 | Not proven | Cinema duplicate, invalid episode relationship, visibility, media URL, ownership and featured state invariants were not exhaustively tested against a disposable database. Existing suites passed many cases but are not end-to-end. |
| B-09 | Not proven | User/admin role updates and dashboard/revenue calculations were not run against seeded staging data; database transaction and concurrent request behavior remain unverified. |

## No production mutation performed

No registration, payment, content change, deletion, or replay tests were sent to production. The DB was not started or modified for this audit.

## Stage B payment findings update

- B-01 invalid-hash mutation: fixed. Signature validation now precedes database access.
- B-02 payment/VIP non-atomic update: fixed in PostgreSQL callback handling with a locked payment row and one transaction for payment status, VIP expiry/role, and user-role junction changes. Concurrent replay is covered by a mocked transaction regression test; live PostgreSQL concurrency remains unverified.
- B-03 IPN outcome acknowledgements: fixed for unknown orders, amount mismatch, invalid checksum, and processing failures; successful receipt acknowledgement remains separate from the actual payment result.
- B-04 payment ID collision risk: remains open. Existing unique DB constraint rejects collisions, but the ID generator has not been redesigned or load-tested.
- B-05 unknown VIP plan fallback: fixed by rejecting unsupported plans with HTTP 400.
