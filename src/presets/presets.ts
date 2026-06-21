import type { Preset } from "./types.ts";

// ---------------------------------------------------------------------------
// US passport / visa (incl. child / baby)
// 2x2 in (51x51 mm). Head height 25-35 mm, target ~30 mm. Head centered, in the
// upper-center. Digital 600x600 min, 1200x1200 max, 300 DPI. No glasses.
// ---------------------------------------------------------------------------
const US_PASSPORT: Preset = {
  id: "us-passport",
  label: "US passport / visa",
  authority: "United States (Dept. of State)",
  description:
    "Square 2×2 in (51×51 mm). Head 25–35 mm, target ~30 mm, in the upper-center. Plain white/off-white background. No glasses.",
  print: { widthMm: 51, heightMm: 51 },
  headHeight: { min: 25, max: 35 },
  // The US rule constrains the eye line rather than crown-to-top-edge directly:
  // eyes should sit 28–35 mm (1 1/8 to 1 3/8 in) from the bottom of a 51 mm photo,
  // i.e. roughly 0.31–0.45 of frame height measured from the top.
  eyeLineFromTop: { min: 0.314, max: 0.451 },
  headWidth: undefined,
  maxRollDeg: 5,
  maxYawDeg: 20,
  maxPitchDeg: 20,
  centerToleranceFrac: 0.04,
  background: "white",
  digital: {
    minPx: { w: 600, h: 600 },
    maxPx: { w: 1200, h: 1200 },
    targetPx: { w: 1200, h: 1200 },
    dpi: 300,
  },
  glassesAllowed: false,
  manualReminders: [
    "Neutral expression (or natural for a baby), eyes open if possible.",
    "No glasses.",
    "Plain white or off-white background, no shadows.",
    "Baby/child: only the child in frame, no other person, no toys or hands.",
    "Taken recently (within the last 6 months) and reflecting your current appearance.",
  ],
  notes:
    "Baby mode: a baby's eyes need not be fully open and the expression need not be neutral. Full face visible, only the child in frame.",
};

// US baby/child variant — same geometry, relaxed reminders. Kept as its own
// preset so the reminder copy and (future) tolerances can diverge.
const US_PASSPORT_BABY: Preset = {
  ...US_PASSPORT,
  id: "us-passport-baby",
  label: "US passport — baby/child",
  description:
    "Same 2×2 in geometry as the US adult photo, with relaxed rules for infants: eyes need not be open, expression need not be neutral.",
  // Babies have proportionally larger heads; allow the eye line a little lower
  // in frame and lean on head-height as the anchor.
  eyeLineFromTop: { min: 0.3, max: 0.55 },
  maxYawDeg: 25,
  maxPitchDeg: 30,
  manualReminders: [
    "Only the child in frame — no other person, no supporting hands or toys visible.",
    "Eyes do not need to be fully open; expression does not need to be neutral.",
    "Full face visible and facing the camera as closely as possible.",
    "Plain white background — lay the baby on a plain white sheet and shoot from directly above if needed.",
    "No glasses. Taken within the last 6 months.",
  ],
  notes:
    "Infant exception to the standard adult rules. Geometry (2×2 in, 25–35 mm head) is unchanged.",
};

// ---------------------------------------------------------------------------
// China VISA (PRIMARY) — PRC Consulate General LA visa photo standard.
// 33 x 48 mm. Head 28-33 mm (primary anchor). Crown-to-top 3-5 mm. Chin-to-
// bottom >= 7 mm (automatic). Head width 15-22 mm SOFT. White background.
// Yaw <= 20, pitch <= 25. No invented file-size limit.
// ---------------------------------------------------------------------------
const CHINA_VISA: Preset = {
  id: "china-visa",
  label: "China visa (COVA)",
  authority: "People's Republic of China (visa / COVA)",
  description:
    "33×48 mm. Head 28–33 mm (primary anchor), crown 3–5 mm below the top edge, ≥7 mm below the chin. White background. Uploaded to COVA.",
  print: { widthMm: 33, heightMm: 48 },
  headHeight: { min: 28, max: 33 },
  crownToTopEdge: { min: 3, max: 5 },
  chinToBottomEdgeMin: 7,
  headWidth: { min: 15, max: 22 }, // SOFT — warn only, never hard-fail.
  maxRollDeg: 5,
  maxYawDeg: 20,
  maxPitchDeg: 25,
  centerToleranceFrac: 0.04,
  background: "white",
  digital: {
    // No official pixel range is published on the visa page. All dims keep the
    // exact 33:48 print aspect (no distortion); export scales with the source up
    // to the max. COVA enforces its own file-size cap at upload time.
    minPx: { w: 354, h: 515 }, // ~272 DPI floor, 33:48
    maxPx: { w: 1200, h: 1745 }, // 33:48
    targetPx: { w: 390, h: 567 }, // 33×48 mm @ 300 DPI
    dpi: 300,
    // Intentionally NO fileSizeKb — do not invent a limit for the visa.
  },
  glassesAllowed: true, // thin, clear lenses only — see reminders.
  manualReminders: [
    "Both ears visible.",
    "No thick frames, no tinted lenses, no reflective lenses. No hats or headscarves (a religious head covering must not cover the face).",
    "Color photo taken within the last 6 months.",
    "Eyes open, lips closed, neutral expression, facing the camera directly.",
    "No light leak or shadow; moderate brightness; natural skin tone; no red-eye; no distortion.",
    "At upload, COVA may show a file-size cap — re-export at lower JPEG quality if it rejects the file.",
  ],
  notes:
    "PRIMARY preset. Source: PRC Consulate General in Los Angeles visa photo standard (page text + the official 贴表用相片 diagram). 不得对照片进行修改，不得使用合成照片 — geometry and background only.",
};

// ---------------------------------------------------------------------------
// China PASSPORT (SECONDARY) — e-passport spec sheet. Same diagram numbers as
// the visa, but adds an explicit JPEG size range and pixel dimensions.
// Glasses allowed if lenses are clear.
// ---------------------------------------------------------------------------
const CHINA_PASSPORT: Preset = {
  id: "china-passport",
  label: "China passport (e-passport)",
  authority: "People's Republic of China (e-passport)",
  description:
    "33×48 mm, same geometry as the China visa. Adds an explicit JPEG 30–80 KB range and 354×472 to 420×560 px digital dimensions.",
  print: { widthMm: 33, heightMm: 48 },
  headHeight: { min: 28, max: 33 },
  crownToTopEdge: { min: 3, max: 5 },
  chinToBottomEdgeMin: 7,
  headWidth: { min: 15, max: 22 },
  maxRollDeg: 5,
  maxYawDeg: 20,
  maxPitchDeg: 25,
  centerToleranceFrac: 0.04,
  background: "white",
  digital: {
    // The e-passport sheet lists 354×472 to 420×560, but those use a 0.75 aspect
    // while the 33×48 mm print is 0.6875. We keep the documented HEIGHT range
    // (472–560) and derive aspect-correct widths so the face is never stretched.
    minPx: { w: 324, h: 472 }, // 472 × (33/48)
    maxPx: { w: 385, h: 560 }, // 560 × (33/48)
    targetPx: { w: 385, h: 560 },
    dpi: 300,
    fileSizeKb: { min: 30, max: 80 },
  },
  glassesAllowed: true,
  manualReminders: [
    "Glasses allowed only if lenses are clear and do not obscure the eyes; no reflections.",
    "Both ears visible. No hats or headscarves (religious exception must not cover the face).",
    "Color photo taken within the last 6 months.",
    "Eyes open, lips closed, neutral expression, facing the camera directly.",
    "No shadow or light leak; natural skin tone; no red-eye.",
  ],
  notes:
    "SECONDARY preset. Source: e-passport spec sheet image. Same diagram numbers as the visa; the practical difference is the explicit file-size and pixel ranges. The sheet's pixel widths (354–420) imply a 0.75 aspect that conflicts with the 33:48 print; we keep the height range and use aspect-correct widths to avoid distortion. Verify pixel dimensions against COVA.",
};

export const PRESETS: Preset[] = [
  CHINA_VISA,
  CHINA_PASSPORT,
  US_PASSPORT,
  US_PASSPORT_BABY,
];

export const DEFAULT_PRESET_ID = CHINA_VISA.id;

export function getPreset(id: string): Preset {
  return PRESETS.find((p) => p.id === id) ?? CHINA_VISA;
}
