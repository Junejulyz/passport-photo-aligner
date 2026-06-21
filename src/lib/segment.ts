// Background segmentation via MediaPipe Image Segmenter (selfie model) and a
// HARD matte-and-fill to solid white.
//
// IMPORTANT: this is NOT generative. We only ever composite the ORIGINAL subject
// pixels over a solid white field. Background pixels are replaced with pure
// white; subject pixels are untouched. No inpainting, no synthesis.

import {
  FilesetResolver,
  ImageSegmenter,
  type ImageSegmenterResult,
} from "@mediapipe/tasks-vision";
import type { BackgroundReport } from "./compliance.ts";

// Self-hosted — same local WASM runtime as the face detector, plus the selfie
// segmentation model in public/mediapipe. No CDN fetches.
const WASM_URL = `${import.meta.env.BASE_URL}mediapipe/wasm`;
const SELFIE_MODEL = `${import.meta.env.BASE_URL}mediapipe/models/selfie_segmenter.tflite`;

let segmenterPromise: Promise<ImageSegmenter> | null = null;

export function loadImageSegmenter(): Promise<ImageSegmenter> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      return ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SELFIE_MODEL, delegate: "GPU" },
        runningMode: "IMAGE",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
    })().catch((err) => {
      segmenterPromise = null;
      throw err;
    });
  }
  return segmenterPromise;
}

export interface WhiteFillOptions {
  /** Confidence above which a pixel is treated as fully subject. */
  keepThreshold: number;
  /** Confidence below which a pixel is treated as fully background. */
  dropThreshold: number;
}

const DEFAULTS: WhiteFillOptions = { keepThreshold: 0.62, dropThreshold: 0.38 };

/**
 * Replace the background of an already-rendered crop canvas with solid white.
 * Returns a NEW canvas plus a background uniformity report.
 */
export async function applyWhiteBackground(
  src: HTMLCanvasElement,
  opts: Partial<WhiteFillOptions> = {}
): Promise<{ canvas: HTMLCanvasElement; report: BackgroundReport }> {
  const { keepThreshold, dropThreshold } = { ...DEFAULTS, ...opts };
  const segmenter = await loadImageSegmenter();
  const result: ImageSegmenterResult = segmenter.segment(src);

  const mask = result.confidenceMasks?.[0];
  const w = src.width;
  const h = src.height;

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d")!;
  octx.drawImage(src, 0, 0);
  const img = octx.getImageData(0, 0, w, h);
  const data = img.data;

  if (mask) {
    const conf = mask.getAsFloat32Array();
    const mw = mask.width;
    const mh = mask.height;
    for (let y = 0; y < h; y++) {
      const my = Math.min(mh - 1, (y * mh / h) | 0);
      for (let x = 0; x < w; x++) {
        const mx = Math.min(mw - 1, (x * mw / w) | 0);
        const c = conf[my * mw + mx]; // probability this pixel is the subject
        // Map confidence to a subject alpha with a soft band between thresholds.
        let a: number;
        if (c >= keepThreshold) a = 1;
        else if (c <= dropThreshold) a = 0;
        else a = (c - dropThreshold) / (keepThreshold - dropThreshold);
        if (a < 1) {
          const i = (y * w + x) * 4;
          data[i] = data[i] * a + 255 * (1 - a);
          data[i + 1] = data[i + 1] * a + 255 * (1 - a);
          data[i + 2] = data[i + 2] * a + 255 * (1 - a);
          data[i + 3] = 255;
        }
      }
    }
    mask.close?.();
  }

  octx.putImageData(img, 0, 0);
  const report = measureBackground(data, w, h);
  return { canvas: out, report };
}

/**
 * Measure background uniformity by sampling a border ring (the region that
 * should be pure white after fill).
 */
export function measureBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number
): BackgroundReport {
  const band = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const lums: number[] = [];
  let white = 0;
  let total = 0;
  const consider = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    lums.push(lum);
    total++;
    if (r > 245 && g > 245 && b > 245) white++;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < band || x >= w - band || y < band || y >= h - band) {
        consider(x, y);
      }
    }
  }
  const mean = lums.reduce((s, v) => s + v, 0) / (lums.length || 1);
  const variance =
    lums.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (lums.length || 1);
  return {
    whiteFraction: total ? white / total : 0,
    uniformityStdDev: Math.sqrt(variance),
  };
}
