import type { CheckItem, CheckStatus } from "../lib/compliance.ts";
import { summarize } from "../lib/compliance.ts";
import { useI18n } from "../i18n.tsx";

const STATUS_META: Record<
  CheckStatus,
  { icon: string; color: string; ring: string }
> = {
  pass: { icon: "✓", color: "text-emerald-400", ring: "bg-emerald-500/15" },
  warn: { icon: "!", color: "text-amber-400", ring: "bg-amber-500/15" },
  fail: { icon: "✕", color: "text-red-400", ring: "bg-red-500/15" },
  unknown: { icon: "?", color: "text-slate-400", ring: "bg-slate-500/15" },
};

export default function CompliancePanel({ items }: { items: CheckItem[] }) {
  const { t } = useI18n();
  const { overall, fails, warns } = summarize(items);
  const headline =
    overall === "pass"
      ? t("comp.summaryPass")
      : overall === "warn"
        ? t("comp.summaryWarn", { n: warns })
        : t("comp.summaryFail", { n: fails });

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {t("comp.title")}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_META[overall].ring} ${STATUS_META[overall].color}`}
        >
          {headline}
        </span>
      </div>
      <ul className="space-y-1.5">
        {items.map((it) => {
          const m = STATUS_META[it.status];
          return (
            <li
              key={it.id}
              className="flex gap-2.5 rounded-lg bg-slate-800/50 px-3 py-2"
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${m.ring} ${m.color}`}
              >
                {m.icon}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-200">
                  {it.label}
                  {it.severity === "soft" && (
                    <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                      {t("common.soft")}
                    </span>
                  )}
                </p>
                <p className="text-[11px] leading-snug text-slate-400">
                  {it.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
