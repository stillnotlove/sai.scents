# v20 — Quiet Instruments

See PERFORMANCE_V20.md for full change summary.

# v19 — Interactive packaging / Quiet HUD

- Based on the supplied sai-18.zip. Existing product records, routes, approved photography, editorial content and demo checkout retained.
- Integrated RC03 into the incense product modal, with original artwork, separate paper / ink / silver foil layers, corrected back panel, 24 visual sticks, inertia, zoom, reset, opening drawer and Photo. No Dieline mode.
- Three.js pinned to 0.180.0 and copied locally to the published distribution at build time. CSS fallback remains available. Viewer initializes on demand and disposes on close.
- Refined modal layout, header navigation feedback, card labels, price legibility, touch targets, focus indication and keyboard trapping; retained the monochrome editorial design and existing page transitions. Pointer highlight updates once per animation frame.
- Original COLD STEEL SVG copied byte-for-byte. No changes to the previously approved product images.
- Local build and browser QA of CSS fallback passed; WebGL and real Vercel deployment not verified in this environment.

---

# SAI v14 — STILL AIR

Baseline: approved SAI v13 (`sai-13.zip`). Changes strictly limited to collection heading, upper descriptor, supporting line, and header divider for the collection page.

- Collection heading changed from `The collection.` to `STILL AIR.`.
- Small eyebrow changed from `SAI / OBJECT INDEX — 001—005` to `SAI / SERIES 001—005`.
- Right supporting copy changed to `An exploration of scent, form and atmosphere.`.
- Removed the hairline at the bottom of the navigation header **on the collection screen only**; navigation underline and all other borders remain intact.
- Preserved the five-object catalogue, layout, hover metal effects, Floating Object modal, bag, portraits, and images unchanged.

No images, palettes, product prices, or routes were changed.


## v15
- Header on collection uses white fill with subtle bottom divider instead of grey band.
- Product tile hover glow changed back to a round specular spot.
- Footer contact line set in one inline CONNECT row without underlines.

## v16 — Floating Object & copy polish
Baseline: approved `sai-15.zip`.
- Added a 395ms floating-object close animation (opacity + restrained blur/scale) for close button, backdrop click and Escape. Page navigation still closes immediately to avoid stacking animations. Motion-reduction settings are respected.
- Philosophy: `but to how it occupies a moment.` begins on its own line.
- Removed `study` from all user-facing product labels, descriptive copy and Philosophy micro-labels. Replaced with `FORM`, `SCENT`, `printed edition`, or neutral phrasing.
- No changes to collection layout, colors, images, pricing or navigation.


## v17 — Connections
- Added dedicated black editorial Connections page, in the Philosophy visual language, with an entry in desktop/mobile navigation.
- Added approved SAI storefront photograph and selected second flag photograph as optimized WebP; retained first supplied flag photo as archival asset (unused).
- Moved CONNECT links from the collection footer to the Connections page.
- Added place text, supplied-design coordinates, conceptual hours, Instagram and email contact.
- Kept Collection, Philosophy, Bag, intro, Floating Object, and motion styling unchanged.


## v18 — Product detail imagery and icon
Baseline: verified `sai-17.zip`. Strictly scoped patch, not a redesign.
- Product detail: Holder now shows the user-supplied third vertical reference, cropped to display the whole steel tray and incense stick within the compact floating window (no geometry changes).
- Product detail: Zine shows the supplied SAI portrait cover; Vinyl shows the supplied SAI white vinyl and sleeve. Both optimized as WebP, with source artwork retained visually.
- Connections: explicit line break before `and attention.` to avoid a stranded `and`.
- Favicon: reused the approved segmented S, now on a circular light-gray mark with transparent surroundings; matching Apple touch icon.
- Existing tiles, routes, page transition timings, styling, prices, Bag and Philosophy unchanged.
