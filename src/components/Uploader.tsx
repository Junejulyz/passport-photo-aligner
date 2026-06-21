import { useCallback, useRef, useState } from "react";
import { useI18n } from "../i18n.tsx";

interface Props {
  onImage: (img: HTMLImageElement, fileName: string) => void;
}

/** Loads a local image into an HTMLImageElement. The file never leaves the device. */
export default function Uploader({ onImage }: Props) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      if (!file.type.startsWith("image/")) {
        setError(t("upload.errType"));
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        onImage(img, file.name);
        // Keep the object URL alive; the <img> keeps using it. It is revoked
        // implicitly when the page unloads.
      };
      img.onerror = () => setError(t("upload.errDecode"));
      img.src = url;
    },
    [onImage, t]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleFile(f);
      }}
      onClick={() => inputRef.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-16 text-center transition ${
        dragOver
          ? "border-sky-400 bg-sky-500/10"
          : "border-slate-700 bg-slate-900/50 hover:border-slate-500"
      }`}
    >
      <svg
        className="h-12 w-12 text-slate-500"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.5}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
        />
      </svg>
      <div>
        <p className="text-sm font-medium text-slate-200">{t("upload.cta")}</p>
        <p className="mt-1 text-xs text-slate-500">{t("upload.privacy")}</p>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
