# Music Hall Redesign Audit

## Scope and current architecture

- The feature is a React 19 + TypeScript/Vite client module at `apps/frontend/src/features/music`.
- `App.tsx` lazy loads `MusicTheaterHub` when the URL view is `music` (`#music` or `?view=music`).
- `MusicTheaterHub` owns the presentation shell and selects one of ten existing tabs. `MusicTheaterProvider` remains the single source of playback, collection, search, and settings state.
- Catalog metadata comes from `musicCatalog.ts` and the free Apple/iTunes metadata endpoints in `musicApiService.ts`. Imported audio blobs, playlists, favorites, and history use IndexedDB. Authenticated playlist metadata can also sync through the existing Express API.
- `MusicPlayerBar` uses the provider's existing audio element and handlers; no second audio element or new playback service is needed.
- Import parsing, local audio storage, synth fallback, playlist ownership, ordering, favorites, and history are business logic and remain untouched by this redesign.

## Existing screen inventory

| Screen | Existing implementation | Redesign focus |
| --- | --- | --- |
| Home | `MusicDashboardView.tsx` | Full-bleed user-supplied music-hall background, editorial hero, balanced listening/trending sections, album and collection showcases |
| Discover | `MusicLibraryViews.tsx` | Editorial page header, collection panels, responsive catalog rows |
| All songs | `MusicLibraryViews.tsx` + `MusicTrackList.tsx` | Library toolbar, filters, readable track rows, touch targets |
| Albums | `MusicLibraryViews.tsx` | Artwork-led grid and existing album detail behavior |
| Artists & composers | `MusicLibraryViews.tsx` | Portrait-led grid and existing artist detail behavior |
| Playlists | `MyMusicCollectionView.tsx` | Collection cards and playlist detail, edit, reorder, delete and play actions |
| Imported music | `MusicImportModal.tsx`, `MusicImportDropzone` | Clear drop area and status presentation, preserve import pipeline |
| Recently played | `MusicLibraryViews.tsx` | Timeline-like grouping while retaining history actions |
| Favorites | `MusicLibraryViews.tsx` | Track library layout and play/remove actions |
| Settings | `MusicLibraryViews.tsx` | Grouped settings panels; retain current settings and reset confirmation |
| Player / queue | `MusicPlayerBar.tsx` | Three-zone desktop player, compact mobile mini-player, expanded view using existing state |

## Confirmed presentation issues

1. Home begins with a text-only panel, so the current identity does not use the supplied theater artwork as a persistent environment.
2. The existing mobile player is a tall multi-row panel above the bottom navigation. It occupies a large portion of the first viewport and can obscure nearby content.
3. Track rows and content cards use mostly the same surface treatment; album, artist, playlist, and library screens lack distinct editorial hierarchy.
4. Shared layout exists, but search shortcut hint, page heading treatment, player expansion, and responsive spacing need clearer reusable patterns.
5. Existing 10-tab routing and content remain present. No data, routes, API contract, schema, or audio behavior needs replacement.

## Safe implementation plan

- Add a music-only design system and background asset; scope styles to the music feature wrapper.
- Refactor presentation in existing components, reusing current provider methods and records.
- Keep local audio blobs in IndexedDB and API catalog metadata in its separate store.
- Keep the current server playlist endpoints and authentication behavior.
- Add only UI state for expanded player; playback continues to use the existing provider audio element.

## Validation plan

- Run frontend typecheck and production build.
- Run existing music feature tests for catalog, import/IndexedDB, player, and hub behavior.
- Inspect production-like browser screenshots at desktop, tablet, and mobile widths.
- Check all ten tabs, keyboard search shortcut, player/queue controls, import modal, reduced-motion styles, and horizontal overflow.

## Validation results

- Frontend TypeScript build: passed.
- Frontend lint: passed.
- Frontend production build: passed; the music route remains a lazy-loaded chunk.
- Full frontend test suite: 40 files passed, 247 tests passed. This includes the three music-specific files (16 tests). JSDOM prints its `HTMLMediaElement.pause()` not-implemented notice during cleanup, but it does not fail tests.
- Chrome visual checks: desktop 1440×980, tablet 900×900, and mobile 390×844. The provided hall image loads as the persistent background and the hero artwork.
- All ten navigation tabs were opened at 390px; each stayed within the viewport with no horizontal overflow. The browser reported no JavaScript errors.
- Ctrl+K focused the global music search.
- Expanded player opened and closed with Escape on desktop and mobile. Existing playback, favorite, playlist, import, history, and settings behavior passed the music integration tests.

## Constraints and risks

- Public API catalog results and imported tracks differ by browser; visual checks must not assume a particular user's local collection.
- The supplied background is 1.68 MB PNG. It is loaded only within the lazy music route and will be darkened through CSS overlays; no content is baked into the image.
- Playlist syncing remains dependent on the existing authenticated API; the redesign does not make local imported audio cloud-synced.
