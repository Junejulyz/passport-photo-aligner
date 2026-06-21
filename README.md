# Passport & Visa Photo Aligner

A fully client-side web tool to crop, align, and compliance-check passport/visa
photos. Upload a photo, the tool auto-positions the crop frame to an official
spec, lets you fine-tune with a guide overlay, replaces the background with
solid white, runs live compliance checks, and exports print- and digital-ready
files.

**The photo never leaves your device.** No backend, no upload, no account. The
MediaPipe WASM runtime and models are self-hosted (`public/mediapipe/`), so the
app makes **no external network requests at all** — it works fully offline once
loaded.

## No appearance alteration

Both the US (as of Jan 1 2026) and China prohibit AI-edited or synthetic photos
(China: 不得对照片进行修改，不得使用合成照片). This tool performs **geometric
operations only** — crop, scale, rotate/straighten — plus a hard matte-and-fill
of the *segmented background* to solid white. Your face and hair pixels are
never altered, retouched, beautified, or generated.

## Stack

- React 19 + Vite 6 + TypeScript
- Tailwind CSS v4
- [`@mediapipe/tasks-vision`](https://www.npmjs.com/package/@mediapipe/tasks-vision)
  Face Landmarker (landmarks + head pose) and Image Segmenter (selfie model)
- All pixel work on `<canvas>`

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build
```

## Languages

The UI is bilingual (English / 中文). Toggle with the button in the top-right;
the choice is saved to `localStorage` and auto-detected from the browser
language on first visit. All strings live in [`src/i18n.tsx`](src/i18n.tsx).

## Deploy to GitHub Pages

This is a static client-side site, so it hosts on GitHub Pages with no server.

1. Push this folder to its own GitHub repo (the `.github/workflows/deploy.yml`
   workflow lives at the repo root).
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub
   Actions**.
3. Push to `main`. The workflow builds and publishes `dist/`. Your site appears
   at `https://<user>.github.io/<repo>/`.

`vite.config.ts` uses `base: "./"` (relative asset paths), so it works under the
project subpath without hardcoding the repo name. The MediaPipe WASM + models
ship in `public/mediapipe/` (~36 MB committed), so the deployed site needs no
CDN and works offline.

## Presets (data-driven)

Defined in [`src/presets/presets.ts`](src/presets/presets.ts):

| Preset | Print | Head height | Vertical anchor | Notes |
| --- | --- | --- | --- | --- |
| **China visa (COVA)** — primary | 33×48 mm | 28–33 mm | crown 3–5 mm below top edge | head width is a soft warning; no invented file-size cap |
| China passport (e-passport) | 33×48 mm | 28–33 mm | crown 3–5 mm below top edge | JPEG auto-tuned to 30–80 KB; 420×560 px |
| US passport / visa | 2×2 in | 25–35 mm (~30) | eye line 28–35 mm from bottom | square; 1200×1200 px; no glasses |
| US passport — baby/child | 2×2 in | 25–35 mm | eye line (relaxed) | eyes need not be open; only the child in frame |

Add a new document type by appending a `Preset` object — all geometry, overlay
math, and checks follow from the data.

## How it works

- **Detection & measurement run on the original full-resolution image.** The
  on-screen preview is only a scaled view; user drag/scale/rotate is a transform
  re-measured against original coordinates every frame
  ([`src/lib/geometry.ts`](src/lib/geometry.ts)).
- **Machine-first placement.** On upload, [`autoPlace`](src/lib/autoPlace.ts)
  sizes and positions the crop so head height hits the spec midpoint, the
  vertical anchor is centered in range, the face is horizontally centered, and
  the frame is straightened to the eye line.
- **The crown is derived, not detected.** Hair makes the true top-of-head fuzzy,
  so the crown is estimated from stable landmarks (chin, forehead, eye line) and
  shown as a tolerance **band**. Drag the yellow handle (or the slider) to
  refine it.
- **Live compliance** ([`src/lib/compliance.ts`](src/lib/compliance.ts)) reports
  pass/warn/fail with measured mm values. Head height, crown-to-top-edge,
  centering, eye-line level, and background are hard; head width and head pose
  (yaw/pitch) are soft warnings.
- **Manual checklist** covers what the tool *can't* verify — expression,
  glasses, both ears visible, lighting, photo recency.

## Export

- Single photo at the preset's pixels/DPI (PNG for US, JPEG for China; China
  passport quality is binary-searched into its KB range).
- A 4×6 in @ 300 DPI print sheet tiled with copies and thin cut guides.
- Switch presets and re-export from the same source photo without re-uploading.
