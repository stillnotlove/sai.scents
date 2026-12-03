# SAI v20 / Quiet Instruments — performance and implementation notes

Baseline: original supplied sai-19.zip. This is a complete static site, not a patch. Original public/assets and original COLD STEEL SVG are byte-identical to v19. Layout, routes, product entries, photography, prices and text are preserved. Rice Smoke remains the product title; its package is labeled COLD STEEL. The design prototype still shows 24 sticks while original packaging says 15.

## Viewer performance
- Removed the runtime Canvas/ImageData noise loops and large procedural texture generation, and runtime PMREM environment conversion. Print and foil masks are precomputed from original SVG faces (3072 px for broad sides and 2048 px for narrow faces / foil). The original editable SVG and vector CSS fallback remain.
- Small, reusable paper tile with base RGB (221,221,224), i.e. #DDDDE0. Grain stays behind print. Neutral restrained normal-based shading, no ACES exposure on sleeve; print uses separate color-managed unlit layer. Foil uses analytic softbox reflections on exact mask. This is a visual approximation of foil, not a measured physical material.
- CSS preview uses a single textured stick bed instead of 192 individual stick faces; same visual count (24). WebGL uses one InstancedMesh for sticks. Removed CSS fallback geometry once WebGL succeeds. WebGL starts only after modal paint, idle/quiet interaction; CSS remains usable if GPU import/init fails. GPU scene draws on demand, stops on hidden tabs/photo mode; pixel ratio limited to 1.5 and target 650k pixels (minimum 1x). Dispose resources on modal close and fallback on context loss.
- Removed full-screen backdrop blur and modal filter animation; removed cursor-driven repaint of entire product card. Only CSS transform and opacity for route and modal motion; shorter transitions. Route-scoped prefetch, mobile hero preload matches breakpoint. No extra animation dependency or CDN.
- Packaging CSS file: 215,516 -> 10,646 bytes (95.1% decrease in this file, not whole-site download size). New separate textures are cacheable assets.

## HUD
- Retain v19 layout and brand typography, but replace pill controls with compact instrument-like squared buttons (6–10px corners). Segmented active navigation, high-contrast bag control and counter, consistent arrow/X icons, clear primary action, grouped +/-/reset, live zoom readout, viewfinder corners. Dark monochrome theme for editorial pages retained. User can still operate by touch and keyboard.
- Validate cart data on load, cap quantity, preserve focus after quantity changes, keep modal focus trap and Escape, guard stale async mount, suspend viewer when hidden. CSS fallback is not a full physical renderer (sticks are a texture).

## Reference skills reviewed
- https://github.com/alton47/threejs-skills/blob/main/skills/threejs-performance/SKILL.md — instancing, avoiding unnecessary draws, memory and profiling.
- https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md — intentional design direction, consistent hierarchy and feedback, screenshot review. Brand-specific direction takes priority.
- https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md and https://github.com/vercel-labs/web-interface-guidelines — keyboard focus, touch targets, responsive controls and efficient animation.
- Project Q codex-skills.txt is a list of names, not installed full skill files. The relevant principles were applied using the public references and existing project code. No claim that all local skills were installed.

## Test scope and limitations
- npm run check (JS syntax, static regression assertions, static build) passed. Browser QA on desktop 1440x900, mobile 390x844, small mobile 320x640 passed (CSS renderer using locally injected assets in Chromium): five products, rotation, zoom, drawer, photo toggle, cart, navigation, no horizontal overflow, keyboard focus and reduced motion. No uncaught JS errors in tested paths.
- Cannot resolve registry.npmjs.org from this environment; alternative download also failed. Actual Three.js renderer, shader compilation, color perception, GPU frame time and live Vercel deployment were NOT tested. Do not equate static QA with measured performance on a real device. Vercel installs pinned three@0.180.0 and copies module/core + license to dist; CSS fallback works without dependency. Local dist included is CSS-capable; Vercel build installs dependency to publish WebGL.
- Tiny text in prerendered masks depends on local font fallback (original SVG includes Andale Mono live text). The original SVG artwork is untouched. Check on actual deployment before approving.

## Deploy
Unpack sai-20.zip into repository root, replacing the contents of v19. Vercel retains existing static configuration (`npm run build`, output `dist`). No manual integration. Keep v19 for rollback. `npm install` then `npm run check` for local verification. See scripts/browser_qa_v20.py for CSS/browser checks.
