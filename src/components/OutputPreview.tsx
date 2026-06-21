import { useEffect, useRef } from "react";
import type { Preset } from "../presets/types.ts";
import { aspectRatio } from "../presets/types.ts";
import { useI18n } from "../i18n.tsx";

interface Props {
  /** The rendered output canvas (with or without white background applied). */
  output: HTMLCanvasElement | null;
  preset: Preset;
  bgApplied: boolean;
}

/** Shows the actual cropped result at the preset aspect ratio. */
export default function OutputPreview({ output, preset, bgApplied }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // Match the backing buffer to the real output so the preview isn't resampled.
    if (output) {
      canvas.width = output.width;
      canvas.height = output.height;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (output) ctx.drawImage(output, 0, 0);
  }, [output]);

  const aspect = aspectRatio(preset);
  const displayW = 220;
  const displayH = Math.round(displayW / aspect);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {t("out.title")}
        </span>
        <span className="text-[11px] text-slate-500">
          {output ? `${output.width}×${output.height}px · ` : ""}
          {preset.print.widthMm}×{preset.print.heightMm} mm
          {bgApplied ? ` · ${t("out.whiteBg")}` : ""}
        </span>
      </div>
      <div
        className="checkerboard mx-auto overflow-hidden rounded-md ring-1 ring-slate-700"
        style={{ width: displayW, height: displayH }}
      >
        <canvas
          ref={ref}
          width={preset.digital.targetPx.w}
          height={preset.digital.targetPx.h}
          style={{ width: displayW, height: displayH }}
        />
      </div>
    </div>
  );
}
