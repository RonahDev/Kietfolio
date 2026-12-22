# Performance Audit — Stage A Baseline

## Measured build artifacts

Production Vite build completed. Static JS/CSS assets in `apps/frontend/dist/assets` totaled **3,323,969 bytes raw** and **918,516 bytes gzip** (gzip level 6 recomputed from built artifacts). CSS is 185,767 bytes raw (~23,841 gzip). Largest chunks include `vendor-player` ~577 KB raw/~178 KB gzip, `vendor-three` ~572 KB/~143 KB, `vendor-charts` ~397 KB/~112 KB, and main index ~468 KB/~135 KB.

The generated `index.html` has modulepreload entries for `vendor-charts`, `vendor-react`, `vendor-three`, GSAP and icon chunks. Therefore the route startup fetch set includes heavy charts/Three.js libraries even though cinema/music/admin scenes also use dynamic chunks. This is a measurable transfer-priority finding; route-specific network waterfalls were unavailable.

## Backend/database

- Node-postgres pool uses max 5 on Vercel and max 20 elsewhere; statement/query timeout is 4 s.
- Prisma and pg both connect to the same DB; query plans and N+1 patterns were not exhaustively measured.
- API request latency, DB pool saturation and serverless cold-start metrics were not benchmarked in this isolated audit.
- No production load test was run.

## Web vitals and limits

LCP, INP, CLS, FCP and TTFB were **not measured**: Chrome/Edge/Playwright/Lighthouse were unavailable. No synthetic values are claimed. The app does use lazy imports for Cinema, Music and admin/modal features, but main HTML preloads large shared vendor chunks.

## Areas to measure in Stage C

Use a browser-capable isolated deployment and representative desktop/mobile profiles; record route cold/warm transfer, LCP/INP/CLS/FCP/TTFB, WebGL frame time and API/database p50/p95 before selecting optimizations. Do not optimize by guesswork.
