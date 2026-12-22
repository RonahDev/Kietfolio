# Accessibility Audit — Stage A

## Evidence

- Semantic React components and some labelled dialogs/buttons are present; the music UI includes at least one reduced-motion test.
- `index.html` declares `lang="en"` although the app supports Vietnamese and changes document language at runtime; default-language semantics should be checked.
- One lint warning indicates a ref is read during render in `PageIntroLoader.tsx:35`.
- No axe/pa11y/browser automation or browser executable was available. Contrast, keyboard/focus flows and responsive overflow were not measured.

## Not yet verified

- Full keyboard paths and focus trap/restore for all modals.
- Screen reader labels/status/error announcements and dynamic language `lang` updates.
- Contrast ratios, touch target sizes, 320/375/768/1024/1440 viewport layouts, zoom/reflow, and mobile overflow.
- Reduced-motion behavior in whale, cinema, GSAP, player and transition scenes.

No accessibility score is claimed from static inspection alone.
