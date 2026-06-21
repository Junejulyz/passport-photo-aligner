// Document preset data model.
//
// Every measurement that drives the geometry lives here as DATA so new document
// types can be added without touching the engine. All linear measurements are in
// millimetres unless the field name ends in `Px`.

/** A closed numeric range [min, max] in millimetres. */
export interface RangeMm {
  min: number;
  max: number;
}

/** How a compliance item is treated when the measured value is out of range. */
export type Severity = "hard" | "soft";

export interface DigitalSpec {
  /** Minimum square/output pixel dimensions (width, height). */
  minPx: { w: number; h: number };
  /** Maximum output pixel dimensions (width, height). */
  maxPx: { w: number; h: number };
  /** Target output pixels actually rendered on export. */
  targetPx: { w: number; h: number };
  dpi: number;
  /** Optional encoded JPEG file-size constraint, in kilobytes. */
  fileSizeKb?: RangeMm;
}

export interface Preset {
  id: string;
  /** Short label for the selector. */
  label: string;
  /** Country / authority, for grouping. */
  authority: string;
  /** Longer human description shown in the UI. */
  description: string;

  /** Printed photo size in mm. The crop aspect ratio is widthMm : heightMm. */
  print: { widthMm: number; heightMm: number };

  /** Chin-to-crown head height range, in mm. The primary anchor. */
  headHeight: RangeMm;
  /** Distance from the crown (top of head) to the top edge of the photo, mm. */
  crownToTopEdge?: RangeMm;
  /** Minimum distance from the chin to the bottom edge of the photo, mm. */
  chinToBottomEdgeMin?: number;
  /** Head width range, mm. Always treated as a soft check. */
  headWidth?: RangeMm;

  /** Where the eye line should sit, as a fraction of frame height from the top. */
  eyeLineFromTop?: RangeMm;

  /** In-plane roll (head tilt) tolerance in degrees. */
  maxRollDeg: number;
  /** Out-of-plane yaw tolerance in degrees. */
  maxYawDeg: number;
  /** Out-of-plane pitch tolerance in degrees. */
  maxPitchDeg: number;

  /** Horizontal-centering tolerance, as a fraction of frame width. */
  centerToleranceFrac: number;

  background: "white";

  digital: DigitalSpec;

  /** Whether glasses are permitted (informational reminder only). */
  glassesAllowed: boolean;

  /** Manual reminders the tool cannot verify automatically. */
  manualReminders: string[];

  /** Notes shown beneath the preset (sourcing, caveats). */
  notes?: string;
}

/** Convenience: the crop frame aspect ratio (width / height) for a preset. */
export function aspectRatio(p: Preset): number {
  return p.print.widthMm / p.print.heightMm;
}

/** The midpoint of a range — used as the auto-placement target. */
export function midpoint(r: RangeMm): number {
  return (r.min + r.max) / 2;
}
