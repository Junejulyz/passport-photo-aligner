// Face landmark detection via MediaPipe Face Landmarker (Tasks Vision), run in
// the browser. Detection is performed on the ORIGINAL full-resolution image.
//
// We expose only the stable, interpretable points we need for geometry, plus a
// head-pose estimate. The crown (top of head) is DERIVED from stable landmarks,
// never read from a hair-top detection, and is hand-adjustable downstream.

import {
  FaceLandmarker,
  FilesetResolver,
  type FaceLandmarkerResult,
} from "@mediapipe/tasks-vision";
import type { Pt } from "./geometry.ts";
import { clamp, radToDeg } from "./geometry.ts";

// Self-hosted: WASM runtime and model ship with the app (public/mediapipe).
// Nothing is fetched from a CDN — the page works fully offline once loaded.
const WASM_URL = `${import.meta.env.BASE_URL}mediapipe/wasm`;
const MODEL_URL = `${import.meta.env.BASE_URL}mediapipe/models/face_landmarker.task`;

// MediaPipe Face Mesh landmark indices we rely on.
const IDX = {
  chin: 152, // bottom of chin (menton)
  foreheadTop: 10, // top-centre of forehead / hairline
  noseTip: 1,
  leftEyeOuter: 33,
  leftEyeInner: 133,
  rightEyeOuter: 263,
  rightEyeInner: 362,
  leftIris: 468, // present with the iris-refined model
  rightIris: 473,
  faceLeft: 234, // right side of image / subject's left cheek edge
  faceRight: 454, // left side of image / subject's right cheek edge
} as const;

export interface DetectedFace {
  chin: Pt;
  foreheadTop: Pt;
  noseTip: Pt;
  leftEye: Pt;
  rightEye: Pt;
  eyeCenter: Pt;
  faceLeft: Pt;
  faceRight: Pt;
  /** Derived top-of-head estimate (NOT a hair detection). Hand-adjustable. */
  crownEstimate: Pt;
  /** Fraction of forehead-to-chin span added above the forehead to reach crown. */
  crownOffsetRatio: number;
  /** In-plane head tilt from the eye line, signed degrees (positive = clockwise). */
  rollDeg: number;
  /** Out-of-plane left/right turn, degrees (absolute used for checks). */
  yawDeg: number;
  /** Out-of-plane up/down nod, degrees. */
  pitchDeg: number;
}

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

export function loadFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      return FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
        runningMode: "IMAGE",
        numFaces: 2, // detect extras so we can warn "more than one face"
        outputFacialTransformationMatrixes: true,
        outputFaceBlendshapes: false,
      });
    })().catch((err) => {
      landmarkerPromise = null; // allow retry
      throw err;
    });
  }
  return landmarkerPromise;
}

const DEFAULT_CROWN_RATIO = 0.42;

/** Recompute the crown estimate for a new offset ratio (e.g. after user drag). */
export function crownFromRatio(
  foreheadTop: Pt,
  chin: Pt,
  ratio: number
): Pt {
  // Face vertical axis, pointing up (forehead is above chin).
  const span = { x: foreheadTop.x - chin.x, y: foreheadTop.y - chin.y };
  return { x: foreheadTop.x + span.x * ratio, y: foreheadTop.y + span.y * ratio };
}

function eulerFromMatrix(m: number[]): {
  pitch: number;
  yaw: number;
  roll: number;
} {
  // Column-major 4x4 -> rotation 3x3 (R = Rz·Ry·Rx convention).
  const r00 = m[0],
    r10 = m[1],
    r20 = m[2];
  const r21 = m[6],
    r22 = m[10];
  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const singular = sy < 1e-6;
  const pitch = singular ? Math.atan2(-m[9], m[5]) : Math.atan2(r21, r22);
  const yaw = Math.atan2(-r20, sy);
  const roll = singular ? 0 : Math.atan2(r10, r00);
  return { pitch: radToDeg(pitch), yaw: radToDeg(yaw), roll: radToDeg(roll) };
}

export interface DetectionResult {
  faces: DetectedFace[];
  /** width/height of the image the landmarks were measured against. */
  imageSize: { w: number; h: number };
}

/**
 * Run detection on a full-resolution image. `source` must already be decoded
 * (HTMLImageElement / ImageBitmap / Canvas). Returns landmarks in IMAGE pixels.
 */
export async function detectFaces(
  source: HTMLImageElement | HTMLCanvasElement | ImageBitmap,
  size: { w: number; h: number }
): Promise<DetectionResult> {
  const landmarker = await loadFaceLandmarker();
  const result: FaceLandmarkerResult = landmarker.detect(source);

  const faces: DetectedFace[] = result.faceLandmarks.map((lm, i) => {
    const px = (idx: number): Pt => ({ x: lm[idx].x * size.w, y: lm[idx].y * size.h });
    const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

    const chin = px(IDX.chin);
    const foreheadTop = px(IDX.foreheadTop);
    const noseTip = px(IDX.noseTip);

    // Prefer iris centres for eye position; fall back to eye corners.
    const hasIris = lm.length > IDX.rightIris;
    const leftEye = hasIris
      ? px(IDX.leftIris)
      : mid(px(IDX.leftEyeOuter), px(IDX.leftEyeInner));
    const rightEye = hasIris
      ? px(IDX.rightIris)
      : mid(px(IDX.rightEyeOuter), px(IDX.rightEyeInner));
    const eyeCenter = mid(leftEye, rightEye);

    const faceLeft = px(IDX.faceLeft);
    const faceRight = px(IDX.faceRight);

    // In-plane roll straight from the eye line — this is exactly what the
    // one-click straighten undoes, so we measure it directly.
    const rollDeg = radToDeg(
      Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x)
    );

    // Yaw / pitch from the facial transformation matrix when available.
    let yawDeg = 0;
    let pitchDeg = 0;
    const mat = result.facialTransformationMatrixes?.[i]?.data;
    if (mat && mat.length >= 16) {
      const e = eulerFromMatrix(Array.from(mat));
      yawDeg = e.yaw;
      pitchDeg = e.pitch;
    } else {
      // Landmark fallback: nose offset from eye-line midpoint, normalized by
      // interocular distance (a rough proxy, not calibrated degrees).
      const interoc = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
      yawDeg = radToDeg(
        Math.asin(clamp((noseTip.x - eyeCenter.x) / (interoc || 1), -1, 1))
      );
    }

    return {
      chin,
      foreheadTop,
      noseTip,
      leftEye,
      rightEye,
      eyeCenter,
      faceLeft,
      faceRight,
      crownEstimate: crownFromRatio(foreheadTop, chin, DEFAULT_CROWN_RATIO),
      crownOffsetRatio: DEFAULT_CROWN_RATIO,
      rollDeg,
      yawDeg,
      pitchDeg,
    };
  });

  return { faces, imageSize: size };
}
