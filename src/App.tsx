import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PresetSelector from "./components/PresetSelector.tsx";
import Uploader from "./components/Uploader.tsx";
import PreviewCanvas from "./components/PreviewCanvas.tsx";
import Controls from "./components/Controls.tsx";
import OutputPreview from "./components/OutputPreview.tsx";
import CompliancePanel from "./components/CompliancePanel.tsx";
import ManualChecklist from "./components/ManualChecklist.tsx";
import ExportPanel from "./components/ExportPanel.tsx";

import { DEFAULT_PRESET_ID, PRESETS, getPreset } from "./presets/presets.ts";
import {
  crownFromRatio,
  detectFaces,
  type DetectedFace,
  type DetectionResult,
} from "./lib/faceDetect.ts";
import { autoPlace, fallbackPlace } from "./lib/autoPlace.ts";
import type { CropTransform } from "./lib/geometry.ts";
import { clampCenter, fitHeight } from "./lib/geometry.ts";
import { renderTarget } from "./lib/export.ts";
import { applyWhiteBackground } from "./lib/segment.ts";
import { evaluate, type BackgroundReport } from "./lib/compliance.ts";
import { useI18n } from "./i18n.tsx";

interface Loaded {
  img: HTMLImageElement;
  name: string;
  size: { w: number; h: number };
}

export default function App() {
  const { t, lang, setLang } = useI18n();
  const [presetId, setPresetId] = useState(DEFAULT_PRESET_ID);
  const preset = getPreset(presetId);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [detection, setDetection] = useState<DetectionResult | null>(null);
  const [crownRatio, setCrownRatio] = useState(0.42);
  const [transform, setTransform] = useState<CropTransform | null>(null);

  const [detecting, setDetecting] = useState(false);
  const [detectMsg, setDetectMsg] = useState<string | null>(null);

  const [bgApplied, setBgApplied] = useState(false);
  const [bgBusy, setBgBusy] = useState(false);
  const [processed, setProcessed] = useState<HTMLCanvasElement | null>(null);
  const [bgReport, setBgReport] = useState<BackgroundReport | undefined>();
  const [exportedKb, setExportedKb] = useState<number | undefined>();

  // The active face with the crown recomputed for the current ratio.
  const face: DetectedFace | null = useMemo(() => {
    const f = detection?.faces[0];
    if (!f) return null;
    return {
      ...f,
      crownEstimate: crownFromRatio(f.foreheadTop, f.chin, crownRatio),
      crownOffsetRatio: crownRatio,
    };
  }, [detection, crownRatio]);

  // --- Image load + detection ---
  const onImage = useCallback(
    async (img: HTMLImageElement, name: string) => {
      const size = { w: img.naturalWidth, h: img.naturalHeight };
      setLoaded({ img, name, size });
      setDetection(null);
      setProcessed(null);
      setBgReport(undefined);
      setExportedKb(undefined);
      setBgApplied(false);
      setTransform(fallbackPlace(size, getPreset(presetId)));
      setDetecting(true);
      setDetectMsg(t("app.loadingModel"));
      try {
        const result = await detectFaces(img, size);
        setDetection(result);
        if (result.faces.length === 0) {
          setDetectMsg(t("app.noFace"));
        } else {
          const f = result.faces[0];
          setCrownRatio(f.crownOffsetRatio);
          setTransform(autoPlace(f, getPreset(presetId), size));
          setDetectMsg(
            result.faces.length > 1
              ? t("app.multiFace", { count: result.faces.length })
              : null
          );
        }
      } catch (e) {
        setDetectMsg(t("app.detectError", { msg: (e as Error).message }));
      } finally {
        setDetecting(false);
      }
    },
    [presetId, t]
  );

  // Re-place when the preset changes (re-export from the same source).
  useEffect(() => {
    if (!loaded) return;
    setExportedKb(undefined);
    if (face) setTransform(autoPlace(face, preset, loaded.size));
    else setTransform(fallbackPlace(loaded.size, preset));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetId]);

  // Constrain manual edits so the crop can never leave the photo (no empty
  // background). Caps zoom-out at the image-fit size and clamps the centre in.
  const handleTransform = useCallback(
    (t: CropTransform) => {
      if (!loaded) return setTransform(t);
      const max = fitHeight(preset, loaded.size);
      const capped = t.heightPx > max ? { ...t, heightPx: max } : t;
      setTransform(clampCenter(capped, preset, loaded.size));
    },
    [loaded, preset]
  );

  // --- Output rendering ---
  const baseOutput = useMemo(() => {
    if (!loaded || !transform) return null;
    return renderTarget(loaded.img, transform, preset);
  }, [loaded, transform, preset]);

  // Background replacement (debounced) when enabled.
  const bgTokenRef = useRef(0);
  useEffect(() => {
    if (!bgApplied || !baseOutput) {
      setProcessed(null);
      setBgReport(undefined);
      return;
    }
    const token = ++bgTokenRef.current;
    setBgBusy(true);
    const handle = setTimeout(async () => {
      try {
        const { canvas, report } = await applyWhiteBackground(baseOutput);
        if (token !== bgTokenRef.current) return;
        setProcessed(canvas);
        setBgReport(report);
      } catch {
        if (token === bgTokenRef.current) setProcessed(null);
      } finally {
        if (token === bgTokenRef.current) setBgBusy(false);
      }
    }, 250);
    return () => clearTimeout(handle);
  }, [bgApplied, baseOutput]);

  const outputCanvas = bgApplied ? processed ?? baseOutput : baseOutput;

  // --- Compliance ---
  const checks = useMemo(() => {
    if (!transform) return [];
    return evaluate({
      preset,
      transform,
      face,
      faceCount: detection?.faces.length ?? 0,
      imageSize: loaded?.size ?? { w: 1, h: 1 },
      outputPx: baseOutput
        ? { w: baseOutput.width, h: baseOutput.height }
        : undefined,
      background: bgApplied ? bgReport : undefined,
      exportedFileSizeKb: exportedKb,
    }, t);
  }, [preset, transform, face, detection, loaded, baseOutput, bgApplied, bgReport, exportedKb, t]);

  const reset = () => {
    if (!loaded) return;
    if (face) setTransform(autoPlace(face, preset, loaded.size));
    else setTransform(fallbackPlace(loaded.size, preset));
  };

  return (
    <div className="min-h-full">
      <header className="border-b border-slate-800 px-5 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-slate-100">
              {t("app.title")}
            </h1>
            <p className="text-[11px] text-slate-500">{t("app.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === "en" ? "zh" : "en")}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              title={lang === "en" ? "切换到中文" : "Switch to English"}
            >
              {lang === "en" ? "中文" : "EN"}
            </button>
            {loaded && (
              <button
                onClick={() => {
                  setLoaded(null);
                  setDetection(null);
                  setTransform(null);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                {t("app.changePhoto")}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-5">
        {!loaded ? (
          <div className="mx-auto max-w-2xl space-y-5">
            <PresetSelector
              presets={PRESETS}
              activeId={presetId}
              onChange={setPresetId}
            />
            <Uploader onImage={onImage} />
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
            {/* Preview */}
            <div className="space-y-3">
              <div className="h-[60vh] min-h-[420px] lg:h-[78vh]">
                {transform && (
                  <PreviewCanvas
                    image={loaded.img}
                    imageSize={loaded.size}
                    preset={preset}
                    transform={transform}
                    face={face}
                    onTransformChange={handleTransform}
                    onCrownRatioChange={setCrownRatio}
                  />
                )}
              </div>
              {(detecting || detectMsg) && (
                <p
                  className={`text-xs ${
                    detecting ? "text-sky-400" : "text-amber-400"
                  }`}
                >
                  {detecting ? t("app.detecting") : detectMsg}
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                {t("app.hint", { w: loaded.size.w, h: loaded.size.h })}
              </p>
            </div>

            {/* Side panels */}
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <PresetSelector
                  presets={PRESETS}
                  activeId={presetId}
                  onChange={setPresetId}
                />
              </div>

              {transform && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <Controls
                    preset={preset}
                    transform={transform}
                    face={face}
                    crownRatio={crownRatio}
                    imageHeight={loaded.size.h}
                    maxHeight={fitHeight(preset, loaded.size)}
                    onTransformChange={handleTransform}
                    onCrownRatioChange={setCrownRatio}
                    onAuto={reset}
                    onReset={reset}
                  />
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <OutputPreview
                  output={outputCanvas}
                  preset={preset}
                  bgApplied={bgApplied}
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <ExportPanel
                  preset={preset}
                  getOutputCanvas={() => outputCanvas}
                  bgApplied={bgApplied}
                  bgBusy={bgBusy}
                  onToggleBg={setBgApplied}
                  onExportedSize={setExportedKb}
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <CompliancePanel items={checks} />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <ManualChecklist preset={preset} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
