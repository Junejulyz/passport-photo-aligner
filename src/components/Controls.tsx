import { useEffect, useRef } from "react";
import type { Preset } from "../presets/types.ts";
import { useI18n } from "../i18n.tsx";
import type { DetectedFace } from "../lib/faceDetect.ts";
import type { CropTransform } from "../lib/geometry.ts";
import { degToRad, radToDeg } from "../lib/geometry.ts";

interface Props {
  preset: Preset;
  transform: CropTransform;
  face: DetectedFace | null;
  crownRatio: number;
  imageHeight: number;
  /** Largest crop height that still fits inside the photo. */
  maxHeight: number;
  onTransformChange: (t: CropTransform) => void;
  onCrownRatioChange: (r: number) => void;
  onAuto: () => void;
  onReset: () => void;
}

function Btn({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export default function Controls({
  preset,
  transform: t,
  face,
  crownRatio,
  imageHeight,
  maxHeight,
  onTransformChange,
  onCrownRatioChange,
  onAuto,
  onReset,
}: Props) {
  const { t: tr } = useI18n();
  const rollDeg = radToDeg(t.rotationRad);

  // Stop the mouse wheel from changing slider values while the user is just
  // scrolling the page over them. Non-passive so preventDefault takes effect.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const block = (e: WheelEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") e.preventDefault();
    };
    root.addEventListener("wheel", block, { passive: false });
    return () => root.removeEventListener("wheel", block);
  }, []);

  const zoom = (factor: number) =>
    onTransformChange({ ...t, heightPx: t.heightPx * factor });

  const straighten = () => {
    if (face) onTransformChange({ ...t, rotationRad: degToRad(face.rollDeg) });
  };

  return (
    <div ref={rootRef} className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Btn onClick={onAuto} disabled={!face}>
          {tr("ctrl.autofit")}
        </Btn>
        <Btn onClick={straighten} disabled={!face}>
          {tr("ctrl.straighten")}
        </Btn>
        <Btn onClick={onReset}>{tr("ctrl.reset")}</Btn>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{tr("ctrl.zoom")}</span>
          <div className="flex gap-1">
            <Btn onClick={() => zoom(1 / 1.04)}>−</Btn>
            <Btn onClick={() => zoom(1.04)}>+</Btn>
          </div>
        </div>
        <input
          type="range"
          min={imageHeight * 0.1}
          max={maxHeight}
          step={1}
          value={Math.min(t.heightPx, maxHeight)}
          onChange={(e) =>
            onTransformChange({ ...t, heightPx: Number(e.target.value) })
          }
          className="w-full accent-sky-500"
        />
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{tr("ctrl.rotation")}</span>
          <span className="tabular-nums text-slate-300">
            {rollDeg.toFixed(1)}°
          </span>
        </div>
        <input
          type="range"
          min={-45}
          max={45}
          step={0.1}
          value={rollDeg}
          onChange={(e) =>
            onTransformChange({ ...t, rotationRad: degToRad(Number(e.target.value)) })
          }
          className="w-full accent-sky-500"
        />
      </div>

      {face && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{tr("ctrl.crown")}</span>
            <span className="tabular-nums text-slate-300">
              {(crownRatio * 100).toFixed(0)}%
            </span>
          </div>
          <input
            type="range"
            min={-0.1}
            max={0.9}
            step={0.005}
            value={crownRatio}
            onChange={(e) => onCrownRatioChange(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
          <p className="text-[11px] leading-snug text-slate-500">
            {tr("ctrl.crownHint", {
              min: preset.headHeight.min,
              max: preset.headHeight.max,
            })}
          </p>
        </div>
      )}
    </div>
  );
}
