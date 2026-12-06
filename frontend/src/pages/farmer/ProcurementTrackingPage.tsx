import React, { useEffect, useState } from "react";
import { CheckCircle2, ClipboardCheck, Scale, Truck } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import { ProcurementTimeline } from "../../types";

export const ProcurementTrackingPage: React.FC = () => {
  const { t } = useApp();
  const [records, setRecords] = useState<ProcurementTimeline[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<ProcurementTimeline[]>("/farmer/procurement-history")
      .then((res) => setRecords(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <PortalLayout title={t("tracking")}>
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-44 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : records.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
            No procurement records yet. Book a mandi slot to begin tracking.
          </div>
        ) : (
          records.map((rec) => {
            const currentIdx = rec.stages.indexOf(rec.current_stage);
            return (
              <div
                key={rec.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {rec.booking_code}
                      </span>
                      <StatusBadge status={rec.current_stage} />
                    </div>
                    <h3 className="text-base font-extrabold mt-1">
                      {rec.crop_name} — {rec.centre_name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      MSP Rate: ₹{rec.msp_rate_per_quintal.toLocaleString("en-IN")}/Qtl
                      {rec.weighbridge_slip_no && ` • Slip: ${rec.weighbridge_slip_no}`}
                    </p>
                  </div>
                  {rec.total_amount !== null && rec.total_amount !== undefined && (
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total MSP Value</p>
                      <p className="text-xl font-extrabold text-forest-700 dark:text-forest-400">
                        ₹{rec.total_amount.toLocaleString("en-IN")}
                      </p>
                    </div>
                  )}
                </div>

                {/* 7-Stage Pipeline Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {rec.stages.map((stage, idx) => {
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={stage}
                        className={`rounded-xl p-2.5 border text-[11px] font-semibold flex items-center gap-1.5 ${
                          done
                            ? "bg-forest-50 dark:bg-forest-950/40 border-forest-300 dark:border-forest-800 text-forest-800 dark:text-forest-300"
                            : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400"
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            done ? "text-forest-600 dark:text-forest-400" : "text-slate-300 dark:text-slate-600"
                          }`}
                        />
                        <span className="truncate">{stage.replace(/_/g, " ")}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Weighbridge & Quality Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-4 text-xs space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200 mb-2">
                      <Scale className="w-4 h-4 text-forest-600" />
                      <span>Weighbridge Measurement</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Gross Weight</span>
                      <span className="font-semibold">{rec.gross_weight_quintals ?? "--"} Qtl</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Tare Weight</span>
                      <span className="font-semibold">{rec.tare_weight_quintals ?? "--"} Qtl</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Net / Accepted Quantity</span>
                      <span className="font-bold text-forest-700 dark:text-forest-400">
                        {rec.accepted_quantity_quintals ?? rec.net_weight_quintals ?? "--"} Qtl
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-4 text-xs space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-200 mb-2">
                      <ClipboardCheck className="w-4 h-4 text-forest-600" />
                      <span>FAQ Quality Inspection</span>
                    </div>
                    {rec.quality_check ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Moisture / Foreign Matter</span>
                          <span className="font-semibold">
                            {rec.quality_check.moisture_pct}% / {rec.quality_check.foreign_matter_pct}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Damaged Grain / Grade</span>
                          <span className="font-semibold">
                            {rec.quality_check.damaged_grain_pct}% • {rec.quality_check.grade}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Inspection Result</span>
                          <span
                            className={`font-bold ${
                              rec.quality_check.passed ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {rec.quality_check.passed ? "PASSED" : "FAILED"}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-slate-500 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" /> Awaiting quality inspection at centre.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </PortalLayout>
  );
};
