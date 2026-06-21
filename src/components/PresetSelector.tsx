import type { Preset } from "../presets/types.ts";
import { useI18n } from "../i18n.tsx";

interface Props {
  presets: Preset[];
  activeId: string;
  onChange: (id: string) => void;
}

export default function PresetSelector({ presets, activeId, onChange }: Props) {
  const { t } = useI18n();
  const active = presets.find((p) => p.id === activeId);
  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium uppercase tracking-wide text-slate-400">
        {t("preset.label")}
      </label>
      <select
        value={activeId}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
      >
        {presets.map((p) => (
          <option key={p.id} value={p.id}>
            {t(`preset.${p.id}.label`)}
          </option>
        ))}
      </select>
      {active && (
        <p className="text-xs leading-relaxed text-slate-400">
          {t(`preset.${active.id}.desc`)}
        </p>
      )}
    </div>
  );
}
