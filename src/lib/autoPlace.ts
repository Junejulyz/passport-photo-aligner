// Machine-first placement: given a detected face, compute the crop transform
// that lands the head within spec — correct head height, correct vertical
// anchor (crown-to-top-edge for China, eye line for US), horizontally centred,
// and straightened so the eye line is level.

import type { Preset } from "../presets/types.ts";
import { aspectRatio, midpoint } from "../presets/types.ts";
import type { DetectedFace } from "./faceDetect.ts";
import type { CropTransform, Pt, Size } from "./geometry.ts";
import { constrainToImage, degToRad } from "./geometry.ts";

function rot(p: Pt, rad: number): Pt {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/**
 * Compute the crop transform that satisfies the preset's vertical anchor and
 * horizontal centring for a detected face, with head height at the range
 * midpoint and the frame straightened to the eye line.
 */
export function autoPlace(
  face: DetectedFace,
  preset: Preset,
  imageSize: Size
): CropTransform {
  const Wmm = preset.print.widthMm;
  const Hmm = preset.print.heightMm;

  // Straighten: rotate the frame to match the eye-line tilt.
  const theta = degToRad(face.rollDeg);

  // Head span (crown -> chin) projected on the (straightened) frame vertical axis.
  const dCrownChin = {
    x: face.chin.x - face.crownEstimate.x,
    y: face.chin.y - face.crownEstimate.y,
  };
  const headSpanPx = Math.abs(rot(dCrownChin, -theta).y);

  // Choose crop height so head height hits the range midpoint.
  const targetHeadMm = midpoint(preset.headHeight);
  const heightPx = (headSpanPx * Hmm) / targetHeadMm;
  const widthPx = heightPx * aspectRatio(preset);

  // Vertical anchor and target (mm from top edge).
  let vAnchor: Pt;
  let vTargetMm: number;
  if (preset.crownToTopEdge) {
    vAnchor = face.crownEstimate;
    vTargetMm = midpoint(preset.crownToTopEdge);
  } else if (preset.eyeLineFromTop) {
    vAnchor = face.eyeCenter;
    vTargetMm = midpoint(preset.eyeLineFromTop) * Hmm; // stored as a fraction
  } else {
    vAnchor = face.eyeCenter;
    vTargetMm = Hmm * 0.4;
  }

  // Horizontal anchor: the face midline (use eye centre x).
  const hAnchor = face.eyeCenter;
  const hTargetMm = Wmm / 2;

  // Required crop-local offsets (centre of crop is the origin).
  const Lv = (vTargetMm / Hmm) * heightPx - heightPx / 2;
  const Lh = (hTargetMm / Wmm) * widthPx - widthPx / 2;

  // Solve for centre c such that:
  //   [rot(vAnchor - c, -theta)]_y = Lv   and   [rot(hAnchor - c, -theta)]_x = Lh.
  // With R = rot(·, -theta) linear: R c = ((R hAnchor)_x - Lh, (R vAnchor)_y - Lv).
  const Rv = rot(vAnchor, -theta);
  const Rh = rot(hAnchor, -theta);
  const Rc = { x: Rh.x - Lh, y: Rv.y - Lv };
  const center = rot(Rc, theta); // c = R^{-1}(Rc)

  // Never let the frame extend past the photo into fabricated white space.
  // If the source is too tight around the head, the frame shrinks to fit and
  // the head-height check reports the (now out-of-range) value honestly.
  return constrainToImage({ center, heightPx, rotationRad: theta }, preset, imageSize);
}

/** Fallback transform when no face is detected: centre the crop in the image. */
export function fallbackPlace(
  imageSize: { w: number; h: number },
  preset: Preset
): CropTransform {
  const aspect = aspectRatio(preset);
  // Fit the crop to ~70% of the smaller image dimension.
  let heightPx = imageSize.h * 0.7;
  if (heightPx * aspect > imageSize.w * 0.9) {
    heightPx = (imageSize.w * 0.9) / aspect;
  }
  return {
    center: { x: imageSize.w / 2, y: imageSize.h / 2 },
    heightPx,
    rotationRad: 0,
  };
}
