import { useState } from "react";
import type { Preset } from "../presets/types.ts";
import { useI18n } from "../i18n.tsx";

/**
 * Items the tool CANNOT reliably judge (expression, glasses, both-ears-visible,
 * lighting shadows, photo recency). Presented as a manual reminder checklist.
 */
export default function ManualChecklist({ preset }: { preset: Preset }) {
  const { t, ta } = useI18n();
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const reminders = ta(`preset.${preset.id}.reminders`);

  const toggle = (i: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };

  return (
    <div className="space-y-2">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {t("manual.title")}
      </span>
      <p className="text-[11px] leading-snug text-slate-500">{t("manual.intro")}</p>
      <ul className="space-y-1">
        {reminders.map((r, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-2 rounded-md px-1 py-1 hover:bg-slate-800/40">
              <input
                type="checkbox"
                checked={checked.has(i)}
                onChange={() => toggle(i)}
                className="mt-0.5 accent-emerald-500"
              />
              <span
                className={`text-[11px] leading-snug ${
                  checked.has(i) ? "text-slate-500 line-through" : "text-slate-300"
                }`}
              >
                {r}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
