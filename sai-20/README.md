# SAI v20 — Quiet Instruments

Full site update. See [PERFORMANCE_V20.md](PERFORMANCE_V20.md) for deployment, changes and QA limitations.

# SAI — Incense & Objects / v19

Full site update based on the user-supplied v18, with the integrated RC03 packaging preview and a restrained HUD refinement.

## Deployment / Vercel

Extract this ZIP and upload its contents to the existing repository root (package.json and vercel.json must be at the root). Vercel uses `npm install` automatically, then `npm run build`, and publishes `dist/`. No manual component integration is required.

Local development: `npm install`, `npm run build`, then serve `dist/` over HTTP (e.g. `python3 -m http.server 4173 -d dist`). For the included prebuilt CSS fallback, simply serve `dist/`. Opening index.html directly with file:// is not supported.

The pinned Three.js 0.180.0 dependency is bundled into the published output by the build script; it is loaded only when the incense card opens. CSS 3D fallback is available if WebGL or the dependency is unavailable. No runtime CDN is required.

Rice Smoke retains its v18 product information. Its packaging viewer explicitly labels the user-supplied COLD STEEL design as the current packaging preview. The prototype visually shows 24 sticks; the printed package still says 15. Existing checkout remains a visual demo, not a payment service.

## Previous v18 notes

# SAI — INCENSE & OBJECTS. (v18)

A standalone lightweight website prototype. The catalogue is titled **STILL AIR.**

## Local preview

```bash
npm run dev
```

Open http://localhost:4173, click the intro, and navigate between Collection, Philosophy, Connections, and Bag.

## Verify / build

```bash
npm run check
python3 scripts/browser_qa_v18.py  # optional; requires Python Playwright + Chromium
```

The Node check validates syntax, core content and referenced assets and builds the static output to `dist/`.

## GitHub / Vercel

Upload the **contents** of this archive to the **SAI-specific** GitHub repository, not the 1337tools repository. In the **existing SAI Vercel project** use Framework Preset `Other`, Build Command `npm run build`, Output Directory `dist`, Root Directory `./`.

## Notes

Checkout is only a visual prototype; no payment is processed. v18 uses the user-supplied artwork in the three product detail panels (Holder, Zine and Vinyl), adds the approved S favicon treatment and corrects the Connections line wrap. The other site sections and effects are unchanged. See `CHANGELOG.md` and `QA_REPORT.md`.
