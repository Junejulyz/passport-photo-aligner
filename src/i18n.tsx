import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "en" | "zh";

type Val = string | string[];
type Dict = Record<string, Val>;

// English strings — also the fallback when a key is missing in another language.
const en: Dict = {
  "app.title": "Passport & Visa Photo Aligner",
  "app.subtitle":
    "100% in-browser · no upload · geometry & background only — no AI edits or retouching",
  "app.changePhoto": "Change photo",
  "app.detecting": "Detecting face…",
  "app.loadingModel": "Loading face model…",
  "app.noFace": "No face detected — position the crop manually.",
  "app.multiFace": "{count} faces found — only one person is allowed.",
  "app.detectError": "Detection unavailable ({msg}). Manual mode.",
  "app.hint":
    "Drag to reposition · Ctrl/⌘ + scroll to zoom · drag the yellow handle to set the crown. Measurements use the original {w}×{h}px image.",

  "upload.cta": "Drop a photo here, or click to choose",
  "upload.privacy":
    "Processed entirely in your browser — the photo never leaves your device.",
  "upload.errType": "Please choose an image file (JPEG or PNG).",
  "upload.errDecode": "Could not decode that image.",

  "preset.label": "Document type",

  "ctrl.autofit": "↺ Auto-fit",
  "ctrl.straighten": "⟲ Straighten",
  "ctrl.reset": "Reset",
  "ctrl.zoom": "Zoom",
  "ctrl.rotation": "Rotation",
  "ctrl.crown": "Crown estimate (top of head)",
  "ctrl.crownHint":
    "Hair makes the true crown fuzzy. Drag the yellow handle or this slider so the crown marker sits at the top of the head. Head height is the {min}–{max} mm band.",

  "out.title": "Output preview",
  "out.whiteBg": "white bg",

  "comp.title": "Live compliance",
  "comp.summaryPass": "All hard checks pass",
  "comp.summaryWarn": "{n} warning(s)",
  "comp.summaryFail": "{n} issue(s) to fix",
  "common.soft": "soft",

  "manual.title": "Check these yourself",
  "manual.intro":
    "The tool only verifies geometry, head pose and background. Confirm the rest by eye:",

  "exp.title": "Background & export",
  "exp.replaceBg": "Replace background with solid white",
  "exp.processing": "processing…",
  "exp.bgNote":
    "Hard matte-and-fill of the segmented background. Your face and hair pixels are never altered or generated.",
  "exp.download": "Download photo ({w}×{h}px)",
  "exp.downloadSheet": "Download 4×6 print sheet",
  "exp.jpegNote": "JPEG quality is auto-tuned to land in {min}–{max} KB.",
  "exp.savedJpeg": "Saved JPEG · {kb} KB · quality {q}%",
  "exp.savedPng": "Saved PNG · {kb} KB",
  "exp.savedSheet": "Saved 4×6 in print sheet @ 300 DPI",
  "exp.failExport": "Export failed: {msg}",
  "exp.failSheet": "Sheet export failed: {msg}",

  // --- Compliance checks ---
  "check.cropBounds.label": "Crop within photo",
  "check.cropBounds.pass": "The crop frame is fully inside your photo.",
  "check.cropBounds.fail":
    "The crop extends past the photo — there isn't enough space around the head. Use a photo taken further back, or with more margin above the head and around the shoulders.",
  "check.sourceRes.label": "Source resolution",
  "check.sourceRes.pass":
    "Crop covers ~{px}px of source → {dpi} DPI at print size. Sharp.",
  "check.sourceRes.fail":
    "Crop covers only ~{px}px of source → {dpi} DPI (need {need}). Output is upscaled and may look soft — use a higher-resolution photo or one taken closer.",
  "check.singleFace.label": "Only one person in frame",
  "check.singleFace.detail":
    "{count} faces detected — only the subject may appear.",
  "check.face.label": "Face detected",
  "check.face.detail":
    "No face detected yet — adjust the crop manually or re-run detection.",
  "check.headHeight.label": "Head height (chin → crown)",
  "check.headHeight.detail":
    "{mm} mm (target {min}–{max} mm). Crown estimate is adjustable.",
  "check.crownTop.label": "Crown → top edge",
  "check.crownTop.detail": "{mm} mm (target {min}–{max} mm).",
  "check.chinBottom.label": "Chin → bottom edge",
  "check.chinBottom.detail": "{mm} mm (min {min} mm).",
  "check.eyeLinePos.label": "Eye line height",
  "check.eyeLinePos.detail": "{mm} mm from top (target {min}–{max} mm).",
  "check.headWidth.label": "Head width (soft)",
  "check.headWidth.detail":
    "{mm} mm (typical {min}–{max} mm). Measured at the cheeks; informational only — never a hard fail.",
  "check.centering.label": "Horizontal centering",
  "check.centering.detail": "{mm} mm from centre (±{tol} mm allowed).",
  "check.roll.label": "Eye line level (roll)",
  "check.roll.detail": "{deg}° tilt (max {max}°). Use Straighten to level it.",
  "check.yaw.label": "Facing camera — yaw",
  "check.yaw.detail": "{deg}° (max {max}°).",
  "check.pitch.label": "Facing camera — pitch",
  "check.pitch.detail": "{deg}° (max {max}°).",
  "check.background.label": "Background uniform white",
  "check.background.run": "Run white-background replacement to evaluate.",
  "check.background.report":
    "{white}% white, σ={sigma}. Apply white-background fill if not yet done.",
  "check.outputDims.label": "Output size & DPI",
  "check.outputDims.detail":
    "Exports {w}×{h}px (~{dpi} DPI at {Wmm}×{Hmm} mm). Allowed {minw}×{minh} to {maxw}×{maxh}.",
  "check.fileSize.label": "JPEG file size",
  "check.fileSize.unknown": "Export to check (target {min}–{max} KB).",
  "check.fileSize.value": "{kb} KB (target {min}–{max} KB).",

  // --- Preset content ---
  "preset.china-visa.label": "China visa (COVA)",
  "preset.china-visa.desc":
    "33×48 mm. Head 28–33 mm (primary anchor), crown 3–5 mm below the top edge, ≥7 mm below the chin. White background. Uploaded to COVA.",
  "preset.china-visa.reminders": [
    "Both ears visible.",
    "No thick frames, no tinted lenses, no reflective lenses. No hats or headscarves (a religious head covering must not cover the face).",
    "Color photo taken within the last 6 months.",
    "Eyes open, lips closed, neutral expression, facing the camera directly.",
    "No light leak or shadow; moderate brightness; natural skin tone; no red-eye; no distortion.",
    "At upload, COVA may show a file-size cap — re-export at lower JPEG quality if it rejects the file.",
  ],
  "preset.china-passport.label": "China passport (e-passport)",
  "preset.china-passport.desc":
    "33×48 mm, same geometry as the China visa. Adds an explicit JPEG 30–80 KB range and aspect-correct digital dimensions.",
  "preset.china-passport.reminders": [
    "Glasses allowed only if lenses are clear and do not obscure the eyes; no reflections.",
    "Both ears visible. No hats or headscarves (religious exception must not cover the face).",
    "Color photo taken within the last 6 months.",
    "Eyes open, lips closed, neutral expression, facing the camera directly.",
    "No shadow or light leak; natural skin tone; no red-eye.",
  ],
  "preset.us-passport.label": "US passport / visa",
  "preset.us-passport.desc":
    "Square 2×2 in (51×51 mm). Head 25–35 mm, target ~30 mm, in the upper-center. Plain white/off-white background. No glasses.",
  "preset.us-passport.reminders": [
    "Neutral expression (or natural for a baby), eyes open if possible.",
    "No glasses.",
    "Plain white or off-white background, no shadows.",
    "Baby/child: only the child in frame, no other person, no toys or hands.",
    "Taken recently (within the last 6 months) and reflecting your current appearance.",
  ],
  "preset.us-passport-baby.label": "US passport — baby/child",
  "preset.us-passport-baby.desc":
    "Same 2×2 in geometry as the US adult photo, with relaxed rules for infants: eyes need not be open, expression need not be neutral.",
  "preset.us-passport-baby.reminders": [
    "Only the child in frame — no other person, no supporting hands or toys visible.",
    "Eyes do not need to be fully open; expression does not need to be neutral.",
    "Full face visible and facing the camera as closely as possible.",
    "Plain white background — lay the baby on a plain white sheet and shoot from directly above if needed.",
    "No glasses. Taken within the last 6 months.",
  ],
};

// 中文
const zh: Dict = {
  "app.title": "护照与签证照片对齐工具",
  "app.subtitle":
    "100% 浏览器内运行 · 不上传 · 仅做几何与背景处理 — 无 AI 修图或美颜",
  "app.changePhoto": "更换照片",
  "app.detecting": "正在检测人脸…",
  "app.loadingModel": "正在加载人脸模型…",
  "app.noFace": "未检测到人脸 — 请手动调整裁剪框。",
  "app.multiFace": "检测到 {count} 张人脸 — 画面中只能有一个人。",
  "app.detectError": "无法进行检测（{msg}）。已切换到手动模式。",
  "app.hint":
    "拖动以移动 · 按住 Ctrl/⌘ 滚动缩放 · 拖动黄色手柄设置头顶。测量基于原始 {w}×{h}px 图像。",

  "upload.cta": "拖拽照片到此，或点击选择",
  "upload.privacy": "全部在你的浏览器内处理 — 照片不会离开你的设备。",
  "upload.errType": "请选择图片文件（JPEG 或 PNG）。",
  "upload.errDecode": "无法解码该图片。",

  "preset.label": "证件类型",

  "ctrl.autofit": "↺ 自动适配",
  "ctrl.straighten": "⟲ 摆正",
  "ctrl.reset": "重置",
  "ctrl.zoom": "缩放",
  "ctrl.rotation": "旋转",
  "ctrl.crown": "头顶估计位置",
  "ctrl.crownHint":
    "头发会让真实头顶难以确定。拖动黄色手柄或此滑块，使头顶标记位于头部最高处。头部高度区间为 {min}–{max} mm。",

  "out.title": "输出预览",
  "out.whiteBg": "白底",

  "comp.title": "实时合规检查",
  "comp.summaryPass": "所有硬性检查通过",
  "comp.summaryWarn": "{n} 条警告",
  "comp.summaryFail": "{n} 项需修正",
  "common.soft": "软性",

  "manual.title": "请自行确认",
  "manual.intro": "本工具仅校验几何、头部姿态与背景。其余请人工确认：",

  "exp.title": "背景与导出",
  "exp.replaceBg": "将背景替换为纯白",
  "exp.processing": "处理中…",
  "exp.bgNote":
    "对分割出的背景做硬性遮罩填充。你的面部与头发像素绝不会被修改或生成。",
  "exp.download": "下载照片（{w}×{h}px）",
  "exp.downloadSheet": "下载 4×6 英寸冲印版",
  "exp.jpegNote": "JPEG 质量将自动调整到 {min}–{max} KB 范围内。",
  "exp.savedJpeg": "已保存 JPEG · {kb} KB · 质量 {q}%",
  "exp.savedPng": "已保存 PNG · {kb} KB",
  "exp.savedSheet": "已保存 4×6 英寸冲印版（300 DPI）",
  "exp.failExport": "导出失败：{msg}",
  "exp.failSheet": "冲印版导出失败：{msg}",

  "check.cropBounds.label": "裁剪框在照片内",
  "check.cropBounds.pass": "裁剪框完全位于照片范围内。",
  "check.cropBounds.fail":
    "裁剪框超出照片范围 — 头部周围空间不足。请使用拍摄距离更远，或头顶与肩部留白更多的照片。",
  "check.sourceRes.label": "源图分辨率",
  "check.sourceRes.pass":
    "裁剪区域覆盖约 {px}px 源像素 → 打印尺寸下 {dpi} DPI。清晰。",
  "check.sourceRes.fail":
    "裁剪区域仅覆盖约 {px}px 源像素 → {dpi} DPI（需 {need}）。输出经过放大，可能偏模糊 — 请使用更高分辨率或拍摄更近的照片。",
  "check.singleFace.label": "画面中只有一人",
  "check.singleFace.detail": "检测到 {count} 张人脸 — 画面中只能出现本人。",
  "check.face.label": "检测到人脸",
  "check.face.detail": "尚未检测到人脸 — 请手动调整裁剪框或重新检测。",
  "check.headHeight.label": "头部高度（下巴 → 头顶）",
  "check.headHeight.detail": "{mm} mm（目标 {min}–{max} mm）。头顶位置可调整。",
  "check.crownTop.label": "头顶 → 上边缘",
  "check.crownTop.detail": "{mm} mm（目标 {min}–{max} mm）。",
  "check.chinBottom.label": "下巴 → 下边缘",
  "check.chinBottom.detail": "{mm} mm（最小 {min} mm）。",
  "check.eyeLinePos.label": "眼睛高度",
  "check.eyeLinePos.detail": "距上边缘 {mm} mm（目标 {min}–{max} mm）。",
  "check.headWidth.label": "头部宽度（软性）",
  "check.headWidth.detail":
    "{mm} mm（通常 {min}–{max} mm）。按脸颊测量，仅供参考，绝不作硬性判定。",
  "check.centering.label": "水平居中",
  "check.centering.detail": "偏离中心 {mm} mm（允许 ±{tol} mm）。",
  "check.roll.label": "眼睛水平（侧倾）",
  "check.roll.detail": "倾斜 {deg}°（最大 {max}°）。可用「摆正」校平。",
  "check.yaw.label": "正对镜头 — 偏航",
  "check.yaw.detail": "{deg}°（最大 {max}°）。",
  "check.pitch.label": "正对镜头 — 俯仰",
  "check.pitch.detail": "{deg}°（最大 {max}°）。",
  "check.background.label": "背景纯白均匀",
  "check.background.run": "运行白底替换后才能评估。",
  "check.background.report":
    "{white}% 为白色，σ={sigma}。如尚未处理请应用白底填充。",
  "check.outputDims.label": "输出尺寸与 DPI",
  "check.outputDims.detail":
    "导出 {w}×{h}px（{Wmm}×{Hmm} mm 下约 {dpi} DPI）。允许 {minw}×{minh} 至 {maxw}×{maxh}。",
  "check.fileSize.label": "JPEG 文件大小",
  "check.fileSize.unknown": "导出后检查（目标 {min}–{max} KB）。",
  "check.fileSize.value": "{kb} KB（目标 {min}–{max} KB）。",

  "preset.china-visa.label": "中国签证（COVA）",
  "preset.china-visa.desc":
    "33×48 mm。头部 28–33 mm（主要基准），头顶距上边缘 3–5 mm，下巴距下边缘 ≥7 mm。白色背景。上传至 COVA。",
  "preset.china-visa.reminders": [
    "双耳可见。",
    "无粗框、无有色镜片、无反光镜片。不戴帽子或头巾（宗教头饰不得遮挡面部）。",
    "近 6 个月内拍摄的彩色照片。",
    "睁眼、闭嘴、表情自然、正对镜头。",
    "无漏光或阴影；亮度适中；肤色自然；无红眼；无变形。",
    "上传时 COVA 可能显示文件大小上限 — 如被拒绝，请用更低的 JPEG 质量重新导出。",
  ],
  "preset.china-passport.label": "中国护照（电子护照）",
  "preset.china-passport.desc":
    "33×48 mm，几何尺寸与中国签证相同。额外要求 JPEG 30–80 KB，并使用比例正确的像素尺寸。",
  "preset.china-passport.reminders": [
    "仅当镜片透明且不遮挡眼睛、无反光时方可戴眼镜。",
    "双耳可见。不戴帽子或头巾（宗教例外不得遮挡面部）。",
    "近 6 个月内拍摄的彩色照片。",
    "睁眼、闭嘴、表情自然、正对镜头。",
    "无阴影或漏光；肤色自然；无红眼。",
  ],
  "preset.us-passport.label": "美国护照 / 签证",
  "preset.us-passport.desc":
    "正方形 2×2 英寸（51×51 mm）。头部 25–35 mm，目标约 30 mm，位于上中部。纯白/米白背景。不戴眼镜。",
  "preset.us-passport.reminders": [
    "表情自然（婴儿可自然状态），尽量睁眼。",
    "不戴眼镜。",
    "纯白或米白背景，无阴影。",
    "婴幼儿：画面中只有孩子，不得有他人、玩具或手。",
    "近期拍摄（6 个月内），符合当前样貌。",
  ],
  "preset.us-passport-baby.label": "美国护照 — 婴幼儿",
  "preset.us-passport-baby.desc":
    "与美国成人照片相同的 2×2 英寸几何尺寸，对婴儿放宽规则：可不睁眼、表情可不中性。",
  "preset.us-passport-baby.reminders": [
    "画面中只有孩子 — 不得出现他人、扶持的手或玩具。",
    "无需完全睁眼；表情无需中性。",
    "完整露出面部，并尽量正对镜头。",
    "纯白背景 — 必要时将婴儿放在纯白床单上从正上方拍摄。",
    "不戴眼镜。近 6 个月内拍摄。",
  ],
};

const DICTS: Record<Lang, Dict> = { en, zh };

export type Translator = (
  key: string,
  params?: Record<string, string | number>
) => string;

function interpolate(s: string, params?: Record<string, string | number>): string {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] != null ? String(params[k]) : `{${k}}`
  );
}

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Translator;
  ta: (key: string) => string[];
}

const I18nContext = createContext<I18nValue | null>(null);

function detectInitial(): Lang {
  try {
    const saved = localStorage.getItem("ppa-lang");
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    /* ignore */
  }
  return typeof navigator !== "undefined" &&
    navigator.language?.toLowerCase().startsWith("zh")
    ? "zh"
    : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectInitial);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("ppa-lang", l);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const lookup = (key: string): Val => {
      const v = DICTS[lang][key];
      if (v != null) return v;
      return DICTS.en[key] ?? key;
    };
    const t: Translator = (key, params) => {
      const v = lookup(key);
      return interpolate(typeof v === "string" ? v : key, params);
    };
    const ta = (key: string): string[] => {
      const v = lookup(key);
      return Array.isArray(v) ? v : [];
    };
    return { lang, setLang, t, ta };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
