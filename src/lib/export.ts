// Rendering & export. All sampling uses the crop transform in original image
// space, so the exported pixels match exactly what the overlay measured.

import type { Preset } from "../presets/types.ts";
import { aspectRatio } from "../presets/types.ts";
import type { CropTransform } from "./geometry.ts";
import { clamp, cropWidthPx } from "./geometry.ts";

export type ImageSource =
  | HTMLImageElement
  | HTMLCanvasElement
  | ImageBitmap;

/**
 * Render the cropped, straightened photo at a given output pixel size by
 * sampling the rotated crop rectangle from the full-resolution source.
 */
export function renderCrop(
  source: ImageSource,
  t: CropTransform,
  preset: Preset,
  outW: number,
  outH: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // White underlay: any region outside the source maps to white, never black.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);

  const cropW = cropWidthPx(t, preset);
  const s = outW / cropW; // uniform scale (aspect preserved)

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.scale(s, s);
  ctx.rotate(-t.rotationRad);
  ctx.translate(-t.center.x, -t.center.y);
  ctx.drawImage(source as CanvasImageSource, 0, 0);
  ctx.restore();
  return canvas;
}

/**
 * The output pixel size that maximises sharpness for this source: use the
 * actual number of source pixels the crop covers, but never below the preset's
 * minimum (print quality floor) nor above its maximum. Aspect always matches the
 * printed photo, so there is never any stretch/distortion.
 *
 *  - High-res source  -> capped at maxPx (we downsample crisply).
 *  - Modest source    -> rendered ~1:1 (no needless upscaling, no detail lost).
 *  - Too-tight source -> floored at minPx (upscaled; flagged by the
 *                        "Source resolution" compliance check).
 */
export function bestOutputSize(
  preset: Preset,
  t: CropTransform
): { w: number; h: number } {
  const aspect = aspectRatio(preset);
  const { minPx, maxPx } = preset.digital;
  // Source pixels available along the crop height.
  let h = clamp(Math.round(t.heightPx), minPx.h, maxPx.h);
  let w = Math.round(h * aspect);
  if (w > maxPx.w) {
    w = maxPx.w;
    h = Math.round(w / aspect);
  }
  return { w, h };
}

/** Render at the best output size the source supports for this preset. */
export function renderTarget(
  source: ImageSource,
  t: CropTransform,
  preset: Preset
): HTMLCanvasElement {
  const { w, h } = bestOutputSize(preset, t);
  return renderCrop(source, t, preset, w, h);
}

/** Effective print resolution (DPI) the source can back at the crop's size. */
export function effectiveDpi(preset: Preset, t: CropTransform): number {
  const printHeightIn = preset.print.heightMm / 25.4;
  return t.heightPx / printHeightIn;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
      type,
      quality
    );
  });
}

export interface EncodeResult {
  blob: Blob;
  sizeKb: number;
  quality: number;
}

/** Encode PNG (lossless). */
export async function encodePng(canvas: HTMLCanvasElement): Promise<EncodeResult> {
  const blob = await canvasToBlob(canvas, "image/png");
  return { blob, sizeKb: blob.size / 1024, quality: 1 };
}

/**
 * Encode JPEG at a fixed high quality, or — when a KB range is supplied — binary
 * search the quality so the encoded size lands inside the range (China passport).
 */
export async function encodeJpeg(
  canvas: HTMLCanvasElement,
  targetKb?: { min: number; max: number }
): Promise<EncodeResult> {
  if (!targetKb) {
    const blob = await canvasToBlob(canvas, "image/jpeg", 0.95);
    return { blob, sizeKb: blob.size / 1024, quality: 0.95 };
  }

  let lo = 0.2;
  let hi = 0.98;
  let best: EncodeResult | null = null;
  for (let iter = 0; iter < 9; iter++) {
    const q = (lo + hi) / 2;
    const blob = await canvasToBlob(canvas, "image/jpeg", q);
    const sizeKb = blob.size / 1024;
    const candidate = { blob, sizeKb, quality: q };
    // Prefer the highest quality that stays at/under the max.
    if (sizeKb > targetKb.max) {
      hi = q;
    } else {
      best = candidate;
      if (sizeKb >= targetKb.min) lo = q; // try to push quality up within range
      else lo = q; // too small — also raise quality
    }
  }
  return best ?? { blob: await canvasToBlob(canvas, "image/jpeg", lo), sizeKb: 0, quality: lo };
}

const MM_PER_INCH = 25.4;

export interface PrintSheetOptions {
  /** Sheet size in inches (default 4x6). */
  sheetInches?: { w: number; h: number };
  dpi?: number;
  /** Gap between photos, mm. */
  gapMm?: number;
}

/**
 * Tile copies of the photo onto a print sheet (default 4×6 in @ 300 DPI) with
 * thin cut guides, for drugstore printing.
 */
export function buildPrintSheet(
  photo: HTMLCanvasElement,
  preset: Preset,
  opts: PrintSheetOptions = {}
): HTMLCanvasElement {
  const dpi = opts.dpi ?? 300;
  const sheetIn = opts.sheetInches ?? { w: 4, h: 6 };
  const gapMm = opts.gapMm ?? 4;
  const pxPerMm = dpi / MM_PER_INCH;

  const sheetW = Math.round(sheetIn.w * dpi);
  const sheetH = Math.round(sheetIn.h * dpi);
  const photoW = Math.round(preset.print.widthMm * pxPerMm);
  const photoH = Math.round(preset.print.heightMm * pxPerMm);
  const gap = Math.round(gapMm * pxPerMm);
  const margin = gap;

  const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (photoW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - margin * 2 + gap) / (photoH + gap)));

  const canvas = document.createElement("canvas");
  canvas.width = sheetW;
  canvas.height = sheetH;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sheetW, sheetH);
  ctx.imageSmoothingQuality = "high";

  const gridW = cols * photoW + (cols - 1) * gap;
  const gridH = rows * photoH + (rows - 1) * gap;
  const startX = Math.round((sheetW - gridW) / 2);
  const startY = Math.round((sheetH - gridH) / 2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (photoW + gap);
      const y = startY + r * (photoH + gap);
      ctx.drawImage(photo, x, y, photoW, photoH);
      // Thin cut guides just outside each photo.
      ctx.strokeStyle = "#9ca3af";
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 0.5, y - 0.5, photoW + 1, photoH + 1);
    }
  }
  return canvas;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function presetAspect(preset: Preset): number {
  return aspectRatio(preset);
}
