import React from "react";
import { AlertTriangle, CheckCircle2, CloudSun, Clock, Users, XCircle } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { CentreReadiness } from "../../types";
import { StatusBadge } from "./StatusBadge";

interface ReadinessCardProps {
  readiness: CentreReadiness;
  compact?: boolean;
}

export const ReadinessCard: React.FC<ReadinessCardProps> = ({ readiness, compact = false }) => {
  const { t } = useApp();

  const rec = readiness.recommendation;
  const config =
    rec === "GO"
      ? {
          border: "border-emerald-200 dark:border-emerald-800/80",
          bg: "bg-emerald-50/70 dark:bg-emerald-950/30",
          icon: <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
          label: t("goAdvice"),
        }
      : rec === "WAIT"
      ? {
          border: "border-amber-200 dark:border-amber-800/80",
          bg: "bg-amber-50/70 dark:bg-amber-950/30",
          icon: <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />,
          label: t("waitAdvice"),
        }
      : {
          border: "border-rose-200 dark:border-rose-800/80",
          bg: "bg-rose-50/70 dark:bg-rose-950/30",
          icon: <XCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
          label: t("rescheduleAdvice"),
        };

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${config.border} ${config.bg}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5">{config.icon}</div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t("readinessTitle")}
              </h3>
              <StatusBadge status={rec} />
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1">
              {config.label}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {readiness.centre_name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <StatusBadge status={readiness.operational_status} />
          <StatusBadge status={readiness.equipment_status} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
        <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Users className="w-3.5 h-3.5" />
            <span>Queue Waiting</span>
          </div>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {readiness.queue_waiting_count}
          </p>
        </div>
        <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            <span>Est. Wait</span>
          </div>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {readiness.estimated_wait_minutes} min
          </p>
        </div>
        <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Staff Active</div>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {readiness.staff_available_count}
          </p>
        </div>
        <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-2.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Slots Available</div>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {readiness.available_slots_today}
          </p>
        </div>
      </div>

      {!compact && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Readiness Signals
            </p>
            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              {readiness.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-forest-600 dark:text-forest-400">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <CloudSun className="w-4 h-4 text-amber-500" />
                <span>Mandi Weather</span>
              </div>
              {readiness.weather.is_demo && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Demo Weather
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              {readiness.weather.temperature_c ?? "--"}°C • {readiness.weather.condition} (Humidity{" "}
              {readiness.weather.humidity_pct ?? "--"}%)
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {readiness.weather.advisory}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
