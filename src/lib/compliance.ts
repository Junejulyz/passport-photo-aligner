// Live compliance evaluation. All geometry is measured against the ORIGINAL
// image via the active crop transform — never the on-screen preview.

import type { Preset, RangeMm, Severity } from "../presets/types.ts";
import type { Translator } from "../i18n.tsx";
import type { DetectedFace } from "./faceDetect.ts";
import type { CropTransform, Size } from "./geometry.ts";
import {
  horizontalMm,
  imageToMm,
  isCropWithinImage,
  radToDeg,
  verticalMm,
} from "./geometry.ts";

export type CheckStatus = "pass" | "warn" | "fail" | "unknown";

export interface CheckItem {
  id: string;
  label: string;
  status: CheckStatus;
  /** Human-readable measured value / explanation. */
  detail: string;
  severity: Severity;
}

export interface BackgroundReport {
  /** Fraction of background pixels that are near-white after fill. */
  whiteFraction: number;
  /** Std-dev of background luminance (lower = more uniform). */
  uniformityStdDev: number;
}

export interface ComplianceInput {
  preset: Preset;
  transform: CropTransform;
  face: DetectedFace | null;
  faceCount: number;
  /** Original image dimensions, for the crop-bounds check. */
  imageSize: Size;
  /** Actual pixel dimensions the photo will export at. */
  outputPx?: Size;
  background?: BackgroundReport;
  exportedFileSizeKb?: number;
}

function fmt(n: number, digits = 1): string {
  return n.toFixed(digits);
}

function rangeStatus(
  value: number,
  range: RangeMm,
  severity: Severity
): CheckStatus {
  if (value >= range.min && value <= range.max) return "pass";
  return severity === "hard" ? "fail" : "warn";
}

export function evaluate(input: ComplianceInput, t: Translator): CheckItem[] {
  const { preset, transform: tr, face } = input;
  const Wmm = preset.print.widthMm;
  const Hmm = preset.print.heightMm;
  const items: CheckItem[] = [];

  // Crop must stay inside the photo — anything outside is fabricated white
  // space, which both authorities treat as an edited/synthetic photo.
  const withinBounds = isCropWithinImage(tr, preset, input.imageSize);
  items.push({
    id: "crop-bounds",
    label: t("check.cropBounds.label"),
    status: withinBounds ? "pass" : "fail",
    detail: withinBounds
      ? t("check.cropBounds.pass")
      : t("check.cropBounds.fail"),
    severity: "hard",
  });

  // Source resolution: can the original photo actually back a sharp print at
  // the crop's size? Measured from the source pixels the crop covers — this is
  // what determines real sharpness, not the chosen export dimensions.
  const printHeightIn = Hmm / 25.4;
  const effDpi = tr.heightPx / printHeightIn;
  const targetDpi = preset.digital.dpi;
  const resStatus: CheckStatus =
    effDpi >= targetDpi ? "pass" : effDpi >= targetDpi * 0.66 ? "warn" : "fail";
  items.push({
    id: "source-resolution",
    label: t("check.sourceRes.label"),
    status: resStatus,
    detail:
      resStatus === "pass"
        ? t("check.sourceRes.pass", {
            px: Math.round(tr.heightPx),
            dpi: Math.round(effDpi),
          })
        : t("check.sourceRes.fail", {
            px: Math.round(tr.heightPx),
            dpi: Math.round(effDpi),
            need: targetDpi,
          }),
    severity: "soft",
  });

  if (input.faceCount > 1) {
    items.push({
      id: "single-face",
      label: t("check.singleFace.label"),
      status: "fail",
      detail: t("check.singleFace.detail", { count: input.faceCount }),
      severity: "hard",
    });
  }

  if (!face) {
    items.push({
      id: "face",
      label: t("check.face.label"),
      status: "unknown",
      detail: t("check.face.detail"),
      severity: "hard",
    });
    return items;
  }

  // --- Head height (primary hard anchor) ---
  const headHeightMm = verticalMm(face.crownEstimate, face.chin, tr, preset);
  items.push({
    id: "head-height",
    label: t("check.headHeight.label"),
    status: rangeStatus(headHeightMm, preset.headHeight, "hard"),
    detail: t("check.headHeight.detail", {
      mm: fmt(headHeightMm),
      min: preset.headHeight.min,
      max: preset.headHeight.max,
    }),
    severity: "hard",
  });

  // --- Crown to top edge (hard, China presets) ---
  if (preset.crownToTopEdge) {
    const crownTopMm = imageToMm(face.crownEstimate, tr, preset).y;
    items.push({
      id: "crown-top",
      label: t("check.crownTop.label"),
      status: rangeStatus(crownTopMm, preset.crownToTopEdge, "hard"),
      detail: t("check.crownTop.detail", {
        mm: fmt(crownTopMm),
        min: preset.crownToTopEdge.min,
        max: preset.crownToTopEdge.max,
      }),
      severity: "hard",
    });
  }

  // --- Chin to bottom edge (derived; satisfied automatically) ---
  if (preset.chinToBottomEdgeMin != null) {
    const chinBottomMm = Hmm - imageToMm(face.chin, tr, preset).y;
    items.push({
      id: "chin-bottom",
      label: t("check.chinBottom.label"),
      status: chinBottomMm >= preset.chinToBottomEdgeMin ? "pass" : "fail",
      detail: t("check.chinBottom.detail", {
        mm: fmt(chinBottomMm),
        min: preset.chinToBottomEdgeMin,
      }),
      severity: "hard",
    });
  }

  // --- Eye line position (US presets) ---
  if (preset.eyeLineFromTop) {
    const eyeFrac = imageToMm(face.eyeCenter, tr, preset).y / Hmm;
    items.push({
      id: "eye-line-pos",
      label: t("check.eyeLinePos.label"),
      status: rangeStatus(eyeFrac, preset.eyeLineFromTop, "hard"),
      detail: t("check.eyeLinePos.detail", {
        mm: fmt(eyeFrac * Hmm),
        min: fmt(preset.eyeLineFromTop.min * Hmm),
        max: fmt(preset.eyeLineFromTop.max * Hmm),
      }),
      severity: "hard",
    });
  }

  // --- Head width (SOFT, informational) ---
  if (preset.headWidth) {
    const headWidthMm = Math.abs(
      horizontalMm(face.faceLeft, face.faceRight, tr, preset)
    );
    items.push({
      id: "head-width",
      label: t("check.headWidth.label"),
      status: rangeStatus(headWidthMm, preset.headWidth, "soft"),
      detail: t("check.headWidth.detail", {
        mm: fmt(headWidthMm),
        min: preset.headWidth.min,
        max: preset.headWidth.max,
      }),
      severity: "soft",
    });
  }

  // --- Horizontal centering (hard) ---
  const centerXmm = imageToMm(face.eyeCenter, tr, preset).x;
  const offsetMm = centerXmm - Wmm / 2;
  const tolMm = preset.centerToleranceFrac * Wmm;
  items.push({
    id: "centering",
    label: t("check.centering.label"),
    status: Math.abs(offsetMm) <= tolMm ? "pass" : "fail",
    detail: t("check.centering.detail", {
      mm: `${offsetMm >= 0 ? "+" : ""}${fmt(offsetMm)}`,
      tol: fmt(tolMm),
    }),
    severity: "hard",
  });

  // --- Eye line level / roll (hard; straighten available) ---
  const residualRoll = face.rollDeg - radToDeg(tr.rotationRad);
  items.push({
    id: "roll",
    label: t("check.roll.label"),
    status: Math.abs(residualRoll) <= preset.maxRollDeg ? "pass" : "fail",
    detail: t("check.roll.detail", {
      deg: fmt(residualRoll),
      max: preset.maxRollDeg,
    }),
    severity: "hard",
  });

  // --- Facing the camera: yaw / pitch (soft warnings) ---
  items.push({
    id: "yaw",
    label: t("check.yaw.label"),
    status: Math.abs(face.yawDeg) <= preset.maxYawDeg ? "pass" : "warn",
    detail: t("check.yaw.detail", { deg: fmt(face.yawDeg), max: preset.maxYawDeg }),
    severity: "soft",
  });
  items.push({
    id: "pitch",
    label: t("check.pitch.label"),
    status: Math.abs(face.pitchDeg) <= preset.maxPitchDeg ? "pass" : "warn",
    detail: t("check.pitch.detail", {
      deg: fmt(face.pitchDeg),
      max: preset.maxPitchDeg,
    }),
    severity: "soft",
  });

  // --- Background uniform white (after replacement) ---
  if (input.background) {
    const { whiteFraction, uniformityStdDev } = input.background;
    const ok = whiteFraction > 0.98 && uniformityStdDev < 6;
    items.push({
      id: "background",
      label: t("check.background.label"),
      status: ok ? "pass" : "warn",
      detail: t("check.background.report", {
        white: fmt(whiteFraction * 100, 1),
        sigma: fmt(uniformityStdDev),
      }),
      severity: "hard",
    });
  } else {
    items.push({
      id: "background",
      label: t("check.background.label"),
      status: "unknown",
      detail: t("check.background.run"),
      severity: "hard",
    });
  }

  // --- Output dimensions / DPI ---
  const d = preset.digital;
  const out = input.outputPx ?? d.targetPx;
  const outDpi = Math.round(out.h / printHeightIn);
  items.push({
    id: "output-dims",
    label: t("check.outputDims.label"),
    status: "pass",
    detail: t("check.outputDims.detail", {
      w: out.w,
      h: out.h,
      dpi: outDpi,
      Wmm,
      Hmm,
      minw: d.minPx.w,
      minh: d.minPx.h,
      maxw: d.maxPx.w,
      maxh: d.maxPx.h,
    }),
    severity: "hard",
  });

  // --- JPEG file size (China passport only) ---
  if (d.fileSizeKb) {
    if (input.exportedFileSizeKb == null) {
      items.push({
        id: "file-size",
        label: t("check.fileSize.label"),
        status: "unknown",
        detail: t("check.fileSize.unknown", {
          min: d.fileSizeKb.min,
          max: d.fileSizeKb.max,
        }),
        severity: "hard",
      });
    } else {
      items.push({
        id: "file-size",
        label: t("check.fileSize.label"),
        status: rangeStatus(input.exportedFileSizeKb, d.fileSizeKb, "hard"),
        detail: t("check.fileSize.value", {
          kb: fmt(input.exportedFileSizeKb, 0),
          min: d.fileSizeKb.min,
          max: d.fileSizeKb.max,
        }),
        severity: "hard",
      });
    }
  }

  return items;
}

/** Overall summary: worst status across hard items, plus soft warnings count. */
export function summarize(items: CheckItem[]): {
  overall: CheckStatus;
  fails: number;
  warns: number;
} {
  let fails = 0;
  let warns = 0;
  for (const it of items) {
    if (it.status === "fail") fails++;
    else if (it.status === "warn") warns++;
  }
  const overall: CheckStatus = fails > 0 ? "fail" : warns > 0 ? "warn" : "pass";
  return { overall, fails, warns };
}
