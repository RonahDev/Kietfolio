# Music Hall Design System

## Visual foundation

The music experience uses the user-provided theater, record player, and piano artwork as a persistent, fixed background across all music tabs. A dark gradient overlay keeps text, artwork, and controls readable.

| Token | Value | Use |
| --- | --- | --- |
| `--mh-bg` | `#0C0B0A` | Base canvas |
| `--mh-surface` | `#171513` | Navigation and panels |
| `--mh-elevated` | `#201C19` | Hover and raised controls |
| `--mh-gold` | `#C9AA70` | Primary action and active state |
| `--mh-champagne` | `#E4D0A0` | Fine highlights |
| `--mh-burgundy` | `#54252F` | Secondary accent |
| `--mh-text` | `#F5F0E8` | Main text |
| `--mh-muted` | `#A49A8B` | Metadata and helper copy |
| `--mh-border` | `rgba(201,170,112,.16)` | Dividers and card edges |

## Typography and spacing

- Headings and artwork titles use the existing Cormorant Garamond stack.
- Controls, labels, metadata, and body copy use the existing sans-serif stack.
- Content width is capped at 1500px on large screens.
- Desktop uses 24–40px section gaps, tablet 22–30px, mobile 20–26px.
- Interactive touch targets are at least 40px where space allows.

## Shared components

- `MusicTheaterHub`: themed canvas, topbar, active page, and global player.
- `MusicSidebar`: desktop navigation and mobile bottom navigation/drawer.
- `MusicTrackList`: track table rows with artwork, playback, favorite, playlist, and import actions.
- Existing album, artist, playlist, import, settings, and modal components keep their current behavior and receive page-specific layouts.
- `MusicPlayerBar`: desktop three-zone player; mobile mini-player; expanded listening view and queue panel.

## Motion and accessibility

- Use short opacity/transform transitions for hover and panel entry.
- Avoid continuous background motion; the supplied artwork is static.
- Preserve focus-visible outlines and button labels.
- Keep `prefers-reduced-motion` support and avoid essential information in hover-only states.
- Use `min-width: 0`, responsive grids, and horizontal-safe controls to prevent overflow.
