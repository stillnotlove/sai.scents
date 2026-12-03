# v20 QA

See PERFORMANCE_V20.md and browser_qa_v20.json for verified checks and limitations.

# SAI v19 — release candidate QA

## Verified
- `npm run check`: app/module syntax, baseline static assertions, new packaging asset assertions, successful dist build.
- Chromium: 1440×900, 390×844 and 320×640. All five products accessible, approved non-incense photos loaded, unpriced product buttons disabled, incense viewer loads with 24 visual sticks, rotation, zoom, open drawer, Photo switch, add to bag without closing, reopening, quantity and totals, Collection / Bag / Connections / Philosophy navigation, no horizontal overflow in incense modal and no uncaught JS exceptions.
- Reduced-motion keyboard flow: Enter opens, Tab wraps through modal, Escape closes and focus returns to product.
- Visual QA: desktop and mobile screenshots inspected; active drawer button hover contrast fixed and small mobile retested.
- Original SVG byte-for-byte identical to the supplied file.

## Limitations
- Network/DNS unavailable; npm dependency could not be downloaded locally. Browser navigation is blocked by the execution environment, so the QA harness loads built HTML/CSS/JS and assets through local blob URLs, disables history writes and substitutes the unavailable Three.js renderer with its normal CSS fallback. Real URL history, persistence across reloads, Safari/iOS, GPU rendering, FPS and Vercel deployment not verified.
- Vercel install/build will copy the pinned Three.js library into dist; the included dist uses CSS fallback until npm installation and rebuild. Silver foil in fallback is a visual approximation, not physically simulated. The exact production WebGL appearance requires a real deployment test.
- The skills source is a name catalog, not actual SKILL.md instructions. General principles of interaction, motion, materials, performance, accessibility and scoped revisions were applied; no claim that unavailable skill instructions were executed.
- Product title remains Rice Smoke; the displayed prototype is labeled COLD STEEL. 24 modeled sticks are a visual prototype, not a change to packaging quantity.
