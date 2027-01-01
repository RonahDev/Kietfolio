# Cinema media consistency — production inspection, 2026-12-29

Production: https://kietfolio-blond.vercel.app/?view=cinema

Scope: the 24 movies stored after the new scheduled sync, their public detail
responses, the corresponding provider detail records, 48 artwork images, and
the frontend source-binding and fallback code. The rendered Cinema also merges
static catalogues and other live sources; the 24-movie comparison is not an
identity certification of that entire merged catalogue.

## Executed checks

| Check | Result |
| --- | --- |
| Production catalogue and detail requests | All 24 returned usable records |
| Movie title versus same-slug provider record | 24/24 match |
| Poster URL versus same-slug provider record | 24/24 match |
| Backdrop URL versus same-slug provider record | 24/24 match |
| Artwork loading and contact-sheet inspection | 48/48 loaded; no obvious unrelated artwork seen |
| Stored synopsis versus cleaned provider synopsis | 23 match; one uses generic filler because source has no synopsis |
| Stored primary stream belongs to same provider record | 24/24 match |
| Stored episode stream URLs occur in that provider record | All 500 match |
| Real Chrome desktop, 1440 × 1000 | Screenshot captured, no page errors or horizontal overflow |
| Real Chrome with mobile viewport, 390 × 844 | Screenshot captured, no page errors or horizontal overflow |
| Existing targeted Cinema tests | 4 files, 28 tests passed |

Matching URLs establish record-level association. Video segments and audio were
not downloaded or played in this inspection. Therefore these checks do not
establish that all scenes inside third-party streams match the named movie, nor
do they certify availability or full playback. Mobile uses browser emulation,
not a physical phone. Artwork was reviewed as a contact sheet, not independently
authenticated against a rights-holder catalogue for every movie.

## Confirmed issues

### High — unrelated sample videos can appear under real movie titles

`apps/frontend/src/features/cinema/services/cinemaService.ts`, in
`fetchBackendLiveMovies`, substitutes the sample **Tears of Steel** when a movie
has no stream. `CinemaVideoPlayer.tsx` also substitutes that video when the
active stream is empty, and its error-recovery button explicitly plays it.
`data/moviesData.ts` additionally assigns sample streams to real movie entries.
Other sample references include Sintel, Elephants Dream and Big Buck Bunny.

This is a source-binding bug even if the sample plays successfully. The correct
behavior is an unavailable state, a verified alternative source for the same
movie, or an explicitly labeled trailer. The 24 checked backend records do have
primary streams; this defect concerns fallback and static catalogue paths.

### High — episode numbers conflate individually subtitled and grouped dubbed episodes

For `dau-pha-thuong-khung-phan-5`, the provider has 221 Vietsub entries and 82
Thuyết Minh entries. Vietsub starts with episodes 01, 02, 03; Thuyết Minh starts
with groups 01–05, 06–10, 11–15.

The ingestion code numbers entries using each server's array index plus one.
The database uniqueness key `(movieId, episodeNumber)` consequently merges
Vietsub episode 02 with the dubbed group 06–10. Bulk persistence takes the last
metadata record for each number. The public API's first names are currently
01–05, 06–10 and so on, while the sources include individual Vietsub episodes.
All 303 URLs belong to the same show, but that does not make episode labels and
server switching correct. The model needs to distinguish episode identity and
grouped coverage from a server's array position before repairing these records.

### Medium — broken posters can be replaced with artwork from another movie

`CinemaMovieCard.tsx` calls `getFallbackPoster(movie.genres, movie.franchise)`.
The fallback utility selects a fixed movie's poster for a genre/franchise, such
as Conan for animation or Mai for drama. That poster is not necessarily the
selected film. A title-labeled neutral placeholder or a verified image attached
to the exact movie would preserve identity. Backdrop callers supplying a title
already have a safer title-labeled SVG path; poster fallback remains different.

### Medium — one checked movie has no real synopsis

`the-melody-of-love` / **Cổ Nhạc Phong Hoa Lục** has no synopsis in the source.
The database currently contains a generic quality claim rather than a plot
description. This should be displayed as missing information until verified
metadata is available.

## Additional boundaries and observations

- Catalogue deduplication matches normalized titles as well as slug and ID.
  Same-title remakes or different seasons can therefore be merged incorrectly;
  this is a code-level risk, not a confirmed collision among these 24 records.
- The first mobile screenshot showed very dark Hero artwork. A subsequent DOM
  probe confirmed that the Hero image loaded and occupied the section. This
  should not be described as an image URL mismatch.
- **Bố Già Học Việc / The Intern (2026)** uses Korean artwork and explicitly
  describes the Korean remake. That is consistent with the 2026 version and
  should not be replaced with the 2015 American poster just because the English
  titles are the same. Independent reference:
  https://tv.apple.com/kr/movie/the-intern/umc.cmc.xswdch2absmk2tg5z272e6z0?l=en

## Reproduction and evidence

The session captured local evidence under `.vercel/` (ignored by Git):

- `movie-consistency-audit.json`: per-film field comparisons and URL membership counts.
- `cinema-artwork-sheet.png`: all 24 poster/backdrop pairs.
- `cinema-desktop-audit.png` and `cinema-mobile-audit.png`: production screenshots.
- `cinema-browser-audit.json`: rendered titles, image URLs, image load states and page errors.

The runtime browser-control tool required by the Computer Use skill was not
available in this session. Browser inspection used Playwright with the installed
Chrome executable; Playwright was installed in a temporary tools directory,
without changing project dependencies. Media requests were blocked during UI
inspection.

Executed test command:

```sh
npm --prefix apps/frontend run test -- src/features/cinema/test/cinemaBugFixes.test.tsx src/features/cinema/test/cinemaPlayer10Cases.test.tsx src/features/cinema/test/catalogComprehensiveAudit.test.ts src/features/cinema/context/CinemaContext.test.tsx
```

The existing error-recovery test currently expects the sample-video fallback
button. Passing that test is not evidence that the fallback movie is correct.
This inspection changed no application code or production data.
