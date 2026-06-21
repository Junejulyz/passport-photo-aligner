import { useState } from "react";
import type { Preset } from "../presets/types.ts";
import {
  buildPrintSheet,
  downloadBlob,
  encodeJpeg,
  encodePng,
} from "../lib/export.ts";
import { useI18n } from "../i18n.tsx";

interface Props {
  preset: Preset;
  /** Returns the current output canvas (with background fill if enabled). */
  getOutputCanvas: () => HTMLCanvasElement | null;
  bgApplied: boolean;
  bgBusy: boolean;
  onToggleBg: (on: boolean) => void;
  onExportedSize: (kb: number) => void;
}

export default function ExportPanel({
  preset,
  getOutputCanvas,
  bgApplied,
  bgBusy,
  onToggleBg,
  onExportedSize,
}: Props) {
  const { t } = useI18n();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const safeName = preset.id;
  const oc = getOutputCanvas();
  const outputDims = oc
    ? { w: oc.width, h: oc.height }
    : preset.digital.targetPx;

  async function exportPhoto() {
    const canvas = getOutputCanvas();
    if (!canvas) return;
    setBusy(true);
    setStatus(null);
    try {
      const useJpeg = preset.authority.includes("China");
      if (useJpeg) {
        const res = await encodeJpeg(canvas, preset.digital.fileSizeKb);
        onExportedSize(res.sizeKb);
        downloadBlob(res.blob, `${safeName}-photo.jpg`);
        setStatus(
          t("exp.savedJpeg", {
            kb: res.sizeKb.toFixed(0),
            q: (res.quality * 100).toFixed(0),
          })
        );
      } else {
        const res = await encodePng(canvas);
        onExportedSize(res.sizeKb);
        downloadBlob(res.blob, `${safeName}-photo.png`);
        setStatus(t("exp.savedPng", { kb: res.sizeKb.toFixed(0) }));
      }
    } catch (e) {
      setStatus(t("exp.failExport", { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  async function exportSheet() {
    const canvas = getOutputCanvas();
    if (!canvas) return;
    setBusy(true);
    setStatus(null);
    try {
      const sheet = buildPrintSheet(canvas, preset);
      const blob = await new Promise<Blob>((resolve, reject) =>
        sheet.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.95)
      );
      downloadBlob(blob, `${safeName}-print-4x6.jpg`);
      setStatus(t("exp.savedSheet"));
    } catch (e) {
      setStatus(t("exp.failSheet", { msg: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {t("exp.title")}
      </span>

      <label className="flex items-center gap-2 rounded-lg bg-slate-800/50 px-3 py-2">
        <input
          type="checkbox"
          checked={bgApplied}
          onChange={(e) => onToggleBg(e.target.checked)}
          className="accent-sky-500"
        />
        <span className="text-xs text-slate-200">{t("exp.replaceBg")}</span>
        {bgBusy && (
          <span className="text-[11px] text-slate-500">{t("exp.processing")}</span>
        )}
      </label>
      <p className="text-[11px] leading-snug text-slate-500">{t("exp.bgNote")}</p>

      <div className="flex flex-col gap-2">
        <button
          onClick={exportPhoto}
          disabled={busy}
          className="rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
        >
          {t("exp.download", {
            w: outputDims.w,
            h: outputDims.h,
          })}
        </button>
        <button
          onClick={exportSheet}
          disabled={busy}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-700 disabled:opacity-50"
        >
          {t("exp.downloadSheet")}
        </button>
      </div>

      {preset.digital.fileSizeKb && (
        <p className="text-[11px] text-slate-500">
          {t("exp.jpegNote", {
            min: preset.digital.fileSizeKb.min,
            max: preset.digital.fileSizeKb.max,
          })}
        </p>
      )}
      {status && <p className="text-[11px] text-emerald-400">{status}</p>}
    </div>
  );
}
