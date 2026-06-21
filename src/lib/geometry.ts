// Pure geometry. Everything here works in ORIGINAL full-resolution image pixel
// space. The on-screen preview is only a scaled view (see PreviewCanvas); it
// never participates in measurement.
//
// The crop is a rectangle in image space defined by a centre, a height in image
// pixels, and an in-plane rotation. Its width is derived from the preset aspect
// ratio. User drag/scale/rotate edits mutate this transform; we always
// re-measure landmarks against it.

import type { Preset } from "../presets/types.ts";
import { aspectRatio } from "../presets/types.ts";

export interface Pt {
  x: number;
  y: number;
}

export interface CropTransform {
  /** Crop-rectangle centre, in image pixels. */
  center: Pt;
  /** Crop-rectangle height, in image pixels. Width = height * aspect. */
  heightPx: number;
  /** In-plane rotation of the crop frame relative to the image, radians. */
  rotationRad: number;
}

export function cropWidthPx(t: CropTransform, p: Preset): number {
  return t.heightPx * aspectRatio(p);
}

/** Millimetres per image pixel implied by this crop (uniform — aspect is preserved). */
export function mmPerPx(t: CropTransform, p: Preset): number {
  return p.print.heightMm / t.heightPx;
}

function rotate(p: Pt, rad: number): Pt {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/**
 * Map an image-space point into crop-local normalized coordinates, where
 * (0,0) is the top-left of the crop frame and (1,1) the bottom-right —
 * regardless of frame rotation.
 */
export function imageToCropUV(p: Pt, t: CropTransform, preset: Preset): Pt {
  const w = cropWidthPx(t, preset);
  const h = t.heightPx;
  const d = { x: p.x - t.center.x, y: p.y - t.center.y };
  const local = rotate(d, -t.rotationRad); // align with frame axes
  return {
    x: (local.x + w / 2) / w,
    y: (local.y + h / 2) / h,
  };
}

/** Map an image-space point to millimetre coordinates within the printed photo. */
export function imageToMm(p: Pt, t: CropTransform, preset: Preset): Pt {
  const uv = imageToCropUV(p, t, preset);
  return {
    x: uv.x * preset.print.widthMm,
    y: uv.y * preset.print.heightMm,
  };
}

/**
 * Vertical millimetre distance between two image points, measured along the
 * crop's vertical axis (so head-tilt straightening is respected). Positive when
 * `lower` is below `upper` in the frame.
 */
export function verticalMm(
  upper: Pt,
  lower: Pt,
  t: CropTransform,
  preset: Preset
): number {
  const d = { x: lower.x - upper.x, y: lower.y - upper.y };
  const local = rotate(d, -t.rotationRad);
  return local.y * mmPerPx(t, preset);
}

/** Horizontal millimetre distance between two image points along the crop's x axis. */
export function horizontalMm(
  a: Pt,
  b: Pt,
  t: CropTransform,
  preset: Preset
): number {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const local = rotate(d, -t.rotationRad);
  return local.x * mmPerPx(t, preset);
}

/** The four corners of the crop rectangle in image space, for overlay drawing. */
export function cropCorners(t: CropTransform, preset: Preset): Pt[] {
  const w = cropWidthPx(t, preset);
  const h = t.heightPx;
  const half = [
    { x: -w / 2, y: -h / 2 },
    { x: w / 2, y: -h / 2 },
    { x: w / 2, y: h / 2 },
    { x: -w / 2, y: h / 2 },
  ];
  return half.map((c) => {
    const r = rotate(c, t.rotationRad);
    return { x: r.x + t.center.x, y: r.y + t.center.y };
  });
}

/**
 * Given a desired position expressed in mm within the frame, return the image
 * point that currently sits there. Inverse of imageToMm. Used to place guide
 * lines (chin line, eye zone, crown band) at fixed mm offsets.
 */
export function mmToImage(mm: Pt, t: CropTransform, preset: Preset): Pt {
  const w = cropWidthPx(t, preset);
  const h = t.heightPx;
  const local = {
    x: (mm.x / preset.print.widthMm) * w - w / 2,
    y: (mm.y / preset.print.heightMm) * h - h / 2,
  };
  const r = rotate(local, t.rotationRad);
  return { x: r.x + t.center.x, y: r.y + t.center.y };
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export interface Size {
  w: number;
  h: number;
}

/**
 * Half-extents of the crop rectangle's axis-aligned bounding box, accounting
 * for rotation. Used to keep the crop inside the image.
 */
export function cropAABBHalf(
  t: CropTransform,
  preset: Preset
): { hx: number; hy: number } {
  const a = cropWidthPx(t, preset) / 2;
  const b = t.heightPx / 2;
  const c = Math.abs(Math.cos(t.rotationRad));
  const s = Math.abs(Math.sin(t.rotationRad));
  return { hx: a * c + b * s, hy: a * s + b * c };
}

/** Largest crop height (at zero rotation) that still fits inside the image. */
export function fitHeight(preset: Preset, size: Size): number {
  return Math.min(size.h, size.w / aspectRatio(preset));
}

/** Shift the crop centre so the whole (rotated) frame stays inside the image. */
export function clampCenter(
  t: CropTransform,
  preset: Preset,
  size: Size
): CropTransform {
  const { hx, hy } = cropAABBHalf(t, preset);
  const cx = hx * 2 <= size.w ? clamp(t.center.x, hx, size.w - hx) : size.w / 2;
  const cy = hy * 2 <= size.h ? clamp(t.center.y, hy, size.h - hy) : size.h / 2;
  return { ...t, center: { x: cx, y: cy } };
}

/**
 * Constrain a transform to the image: shrink the frame if it is larger than the
 * image (so we never sample — and fill white — outside the photo), then clamp
 * the centre inside. Used by auto-fit. If the frame shrinks, head height will
 * read larger than target, which the compliance panel reports honestly.
 */
export function constrainToImage(
  t: CropTransform,
  preset: Preset,
  size: Size
): CropTransform {
  let tr = t;
  const { hx, hy } = cropAABBHalf(tr, preset);
  if (hx * 2 > size.w || hy * 2 > size.h) {
    const scale = Math.min(size.w / (hx * 2), size.h / (hy * 2));
    tr = { ...tr, heightPx: tr.heightPx * scale };
  }
  return clampCenter(tr, preset, size);
}

/** True when every corner of the crop lies within the image bounds. */
export function isCropWithinImage(
  t: CropTransform,
  preset: Preset,
  size: Size
): boolean {
  const eps = 0.5;
  return cropCorners(t, preset).every(
    (p) =>
      p.x >= -eps && p.y >= -eps && p.x <= size.w + eps && p.y <= size.h + eps
  );
}

export function radToDeg(r: number): number {
  return (r * 180) / Math.PI;
}

export function degToRad(d: number): number {
  return (d * Math.PI) / 180;
}
