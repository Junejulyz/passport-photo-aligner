import { useEffect, useRef } from "react";
import type { Preset } from "../presets/types.ts";
import type { DetectedFace } from "../lib/faceDetect.ts";
import type { CropTransform, Pt } from "../lib/geometry.ts";
import { clamp, cropCorners, imageToMm, mmToImage } from "../lib/geometry.ts";

interface Props {
  image: HTMLImageElement;
  imageSize: { w: number; h: number };
  preset: Preset;
  transform: CropTransform;
  face: DetectedFace | null;
  onTransformChange: (t: CropTransform) => void;
  onCrownRatioChange: (ratio: number) => void;
}

type DragMode = "none" | "move" | "crown";

const CROWN_HANDLE_R = 9;

export default function PreviewCanvas({
  image,
  imageSize,
  preset,
  transform,
  face,
  onTransformChange,
  onCrownRatioChange,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef({ scale: 1, offX: 0, offY: 0 });
  const dragRef = useRef<{
    mode: DragMode;
    lastImg: Pt;
  }>({ mode: "none", lastImg: { x: 0, y: 0 } });

  // Latest props for use inside event handlers without re-binding.
  const stateRef = useRef({ transform, face, preset });
  stateRef.current = { transform, face, preset };
  const cbRef = useRef({ onTransformChange, onCrownRatioChange });
  cbRef.current = { onTransformChange, onCrownRatioChange };

  function computeView(cw: number, ch: number) {
    const scale = Math.min(cw / imageSize.w, ch / imageSize.h);
    const offX = (cw - imageSize.w * scale) / 2;
    const offY = (ch - imageSize.h * scale) / 2;
    viewRef.current = { scale, offX, offY };
  }

  function toScreen(p: Pt): Pt {
    const v = viewRef.current;
    return { x: p.x * v.scale + v.offX, y: p.y * v.scale + v.offY };
  }
  function toImage(sx: number, sy: number): Pt {
    const v = viewRef.current;
    return { x: (sx - v.offX) / v.scale, y: (sy - v.offY) / v.scale };
  }

  function draw() {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const dpr = window.devicePixelRatio || 1;
    const cw = wrap.clientWidth;
    const ch = wrap.clientHeight;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    computeView(cw, ch);
    const { transform: t, face: f, preset: p } = stateRef.current;

    // 1. The source image.
    ctx.drawImage(image, viewRef.current.offX, viewRef.current.offY, imageSize.w * viewRef.current.scale, imageSize.h * viewRef.current.scale);

    const corners = cropCorners(t, p).map(toScreen);

    // 2. Dim everything, then restore brightness inside the crop.
    ctx.fillStyle = "rgba(8, 12, 22, 0.62)";
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.beginPath();
    corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(image, viewRef.current.offX, viewRef.current.offY, imageSize.w * viewRef.current.scale, imageSize.h * viewRef.current.scale);
    ctx.restore();

    // 3. Crop frame border.
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
    ctx.closePath();
    ctx.stroke();

    // Helper to draw a horizontal guide line across the crop at a given mm-y.
    const guideLine = (mmY: number, color: string, dash: number[] = []) => {
      const a = toScreen(mmToImage({ x: 0, y: mmY }, t, p));
      const b = toScreen(mmToImage({ x: p.print.widthMm, y: mmY }, t, p));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    };

    // Helper to draw a translucent band between two mm-y values.
    const guideBand = (mmTop: number, mmBot: number, fill: string) => {
      const pts = [
        mmToImage({ x: 0, y: mmTop }, t, p),
        mmToImage({ x: p.print.widthMm, y: mmTop }, t, p),
        mmToImage({ x: p.print.widthMm, y: mmBot }, t, p),
        mmToImage({ x: 0, y: mmBot }, t, p),
      ].map(toScreen);
      ctx.save();
      ctx.fillStyle = fill;
      ctx.beginPath();
      pts.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // 4. Crown tolerance BAND + eye/chin lines.
    if (p.crownToTopEdge) {
      guideBand(p.crownToTopEdge.min, p.crownToTopEdge.max, "rgba(250, 204, 21, 0.18)");
      guideLine(p.crownToTopEdge.min, "rgba(250,204,21,0.7)", [4, 3]);
      guideLine(p.crownToTopEdge.max, "rgba(250,204,21,0.7)", [4, 3]);
    } else if (p.eyeLineFromTop) {
      guideBand(
        p.eyeLineFromTop.min * p.print.heightMm,
        p.eyeLineFromTop.max * p.print.heightMm,
        "rgba(74, 222, 128, 0.16)"
      );
    }

    if (f) {
      const chinMm = imageToMm(f.chin, t, p).y;
      const eyeMm = imageToMm(f.eyeCenter, t, p).y;

      // For US presets, show the crown tolerance band derived from head height.
      if (!p.crownToTopEdge) {
        guideBand(
          chinMm - p.headHeight.max,
          chinMm - p.headHeight.min,
          "rgba(250, 204, 21, 0.18)"
        );
      }

      guideLine(eyeMm, "rgba(56,189,248,0.9)"); // eye line
      guideLine(chinMm, "rgba(248,113,113,0.9)"); // chin line

      // Landmark markers.
      const dot = (pt: Pt, r: number, color: string) => {
        const s = toScreen(pt);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      dot(f.eyeCenter, 3, "#38bdf8");
      dot(f.chin, 3, "#f87171");

      // Crown handle (draggable). Drawn last so it sits on top.
      const cs = toScreen(f.crownEstimate);
      ctx.strokeStyle = "#0b1120";
      ctx.lineWidth = 2;
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(cs.x, cs.y, CROWN_HANDLE_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0b1120";
      ctx.font = "bold 10px ui-sans-serif, system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⤒", cs.x, cs.y);
    } else {
      // No face: center vertical guide only.
      guideLine(0, "rgba(148,163,184,0.4)");
    }
  }

  // Redraw on any relevant change.
  useEffect(draw);

  // Redraw on container resize.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(wrap);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image]);

  // --- Pointer interaction ---
  function onPointerDown(e: React.PointerEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const imgPt = toImage(sx, sy);
    const { face: f } = stateRef.current;

    if (f) {
      const cs = toScreen(f.crownEstimate);
      if (Math.hypot(cs.x - sx, cs.y - sy) <= CROWN_HANDLE_R + 4) {
        dragRef.current = { mode: "crown", lastImg: imgPt };
        (e.target as Element).setPointerCapture(e.pointerId);
        return;
      }
    }
    dragRef.current = { mode: "move", lastImg: imgPt };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (drag.mode === "none") return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const imgPt = toImage(sx, sy);
    const { transform: t, face: f } = stateRef.current;

    if (drag.mode === "move") {
      const dx = imgPt.x - drag.lastImg.x;
      const dy = imgPt.y - drag.lastImg.y;
      onTransformChange({ ...t, center: { x: t.center.x + dx, y: t.center.y + dy } });
    } else if (drag.mode === "crown" && f) {
      // Project the pointer onto the face vertical axis (forehead -> up) and
      // convert to a crown-offset ratio.
      const span = { x: f.foreheadTop.x - f.chin.x, y: f.foreheadTop.y - f.chin.y };
      const len = Math.hypot(span.x, span.y) || 1;
      const up = { x: span.x / len, y: span.y / len };
      const rel = { x: imgPt.x - f.foreheadTop.x, y: imgPt.y - f.foreheadTop.y };
      const proj = rel.x * up.x + rel.y * up.y; // px above forehead
      onCrownRatioChange(clamp(proj / len, -0.2, 1.2));
    }
    drag.lastImg = imgPt;
  }

  function endDrag(e: React.PointerEvent) {
    dragRef.current.mode = "none";
    try {
      (e.target as Element).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  // Wheel zoom is gated behind Ctrl/⌘ so ordinary page scrolling over the (tall)
  // canvas scrolls the page instead of accidentally zooming. Uses a non-passive
  // native listener so preventDefault works.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handler = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return; // let the page scroll
      e.preventDefault();
      const { transform: t } = stateRef.current;
      const factor = Math.exp(-e.deltaY * 0.0015);
      const next = clamp(
        t.heightPx * factor,
        imageSize.h * 0.05,
        imageSize.h * 5
      );
      cbRef.current.onTransformChange({ ...t, heightPx: next });
    };
    canvas.addEventListener("wheel", handler, { passive: false });
    return () => canvas.removeEventListener("wheel", handler);
  }, [imageSize.h]);

  return (
    <div
      ref={wrapRef}
      className="checkerboard relative h-full w-full overflow-hidden rounded-xl"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 touch-none"
        style={{ cursor: dragRef.current.mode === "move" ? "grabbing" : "grab" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      />
    </div>
  );
}
