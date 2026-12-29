# CinemaStream UI redesign inventory

## Existing application shape

CinemaStream is an embedded React feature inside the portfolio frontend. The application switches between portfolio, cinema, music, and admin views in the existing shell; CinemaStream does not currently use a separate URL router for every movie page. The redesign keeps that navigation model and changes presentation components in place.

Movie listings are assembled from the existing cinema context and service layer, which combine the curated catalog, remote provider results, and the backend live catalog. No list was replaced with reference-image samples, and this UI work makes no database or API changes.

## Existing page and flow mapping

| Existing view or flow | Existing implementation | Redesign treatment |
| --- | --- | --- |
| Cinema landing page | `CinemaStreamHub` + `CinemaHero` + `CinemaCarouselRow` | New fixed collapsible sidebar, global search bar, cosmic backdrop treatment, genre rail, and shared movie-card/carousel styling. Hero continues using the selected real featured movie. |
| Explore/search results | Search state and `CinemaViewTab` filtering in `CinemaContext` / `CinemaStreamHub` | Search remains connected to local filtering and remote search; the same cinematic results grid is used. An `explore` view opens the existing catalog. |
| Genre discovery | Existing genre groups, chips and `selectedGenre` | Sidebar genre panel and horizontal landing-page genre rail use the existing genre data and selection handlers. |
| Theatrical, movies, series, trending | Existing `CinemaViewTab` filters | Sidebar destinations change the existing tab state; movie records and filters remain unchanged. |
| Top rated | Existing movie ratings | Added a presentation-only `top-rated` ordering of the current loaded movies, with no new API contract. |
| Watchlist | Existing watchlist state and local persistence | Sidebar badge and existing watchlist view remain connected to the same state and toggles. |
| Movie details | `CinemaDetailModal` | Modal layout and accent/surface colors updated while retaining current metadata, trailer, favorite, and playback actions. |
| Movie playback | `CinemaVideoPlayer` | Styling updated in place. Existing player, server, quality, subtitle, episode, and progress behavior stays in the current component. |
| VIP | Existing VIP modal/state | Kept as the same action in the top navigation; membership and payment behavior are untouched. |
| Authentication/account | Existing shared auth context and `AuthModal` | Sign-in, sign-up, Google auth, reset help, validation, and sign-out flows are unchanged; the modal was rethemed to the same navy, purple, and cyan palette. |
| Admin | Existing `AdminLayout` and page tabs | Existing routes-by-state, role checks, services, and page operations remain. Shared shell and component palette were restyled; no permissions or admin operations changed. |
| Music / portfolio return / intro replay | Existing app events and callbacks | Preserved in the top navigation. |

## Features not present in the repository

The current CinemaStream feature has no dedicated country page/model, private watch-history route, or separate user-profile dashboard to redesign. Continue-watching data is exposed through the existing progress state, and account data is handled by the shared authentication flow. The redesign does not invent these screens or fabricate user data.

## Changed presentation files

- `apps/frontend/src/features/cinema/CinemaStreamHub.tsx`
- `apps/frontend/src/features/cinema/components/CinemaNavbar.tsx`
- `apps/frontend/src/features/cinema/cinema.css`
- Cinema hero, card, carousel, footer, detail, player, and intro presentation components
- Shared authentication modal presentation
- `apps/frontend/src/features/cinema/types/cinema.ts` (presentation view identifiers only)
- `apps/frontend/src/features/admin/admin.css`
- Admin layout, sidebar, navbar, dashboard modal, and page color tokens

No backend, Prisma schema, database, API service, or movie data files are part of this redesign.
