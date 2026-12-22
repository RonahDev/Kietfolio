# Animation Audit — Stage A

## Observed systems

- GSAP/ScrollTrigger is registered in shared animation helpers and used by scroll-reveal hooks.
- Three.js appears in global particles, whale scene, hero scene and cinema curtain/intro.
- Media playback and music theater have separate player/effect lifecycles.
- `prefers-reduced-motion` is checked in animation helpers and has at least one music test.
- Reviewed scenes use requestAnimationFrame cancellation and dispose several Three.js geometries/materials/renderers on unmount.

## Findings and limits

- Build/preload includes `vendor-three` (~572 KB raw) in the initial modulepreload set; this affects startup bandwidth whether or not all scene work is immediately visible.
- Lifecycle cleanup exists in sampled scenes; no proven leak was established from static review.
- No GPU/CPU/frame-drop, mobile throttling, route-transition visual, or long-session memory test ran because browser tooling was unavailable.
- Reduced-motion coverage is partial; no complete scene-by-scene behavior verification was possible.
- Preserve visual identity; any optimization should be based on browser traces and reduced-motion/mobile evidence in Stage C.
