import React, { useEffect, useState } from "react";
import { AlertCircle, IndianRupee } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import { PaymentRecord } from "../../types";

export const PaymentsPage: React.FC = () => {
  const { t } = useApp();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<PaymentRecord[]>("/farmer/payments")
      .then((res) => setPayments(res.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const totalPaid = payments
    .filter((p) => p.status === "PAID")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalProcessing = payments
    .filter((p) => p.status !== "PAID")
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <PortalLayout title={t("payments")}>
      <div className="space-y-5">
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <b>{t("simulatedPaymentNote")}</b> — References (DEMO-PFMS-*) simulate Direct Benefit
            Transfer (DBT) settlement status for demonstration.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <p className="text-xs text-slate-500 font-semibold uppercase">Total Settled (Demo)</p>
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1">
              <IndianRupee className="w-5 h-5" />
              {totalPaid.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <p className="text-xs text-slate-500 font-semibold uppercase">
              Pending / Processing (Demo)
            </p>
            <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
              <IndianRupee className="w-5 h-5" />
              {totalProcessing.toLocaleString("en-IN")}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading payments...</div>
          ) : payments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No payment records generated yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Booking / Crop</th>
                    <th className="px-4 py-3">Centre</th>
                    <th className="px-4 py-3">Qty (Qtl)</th>
                    <th className="px-4 py-3">MSP Rate</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono text-xs">
                        <div>{p.payment_reference}</div>
                        {p.is_simulated && (
                          <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                            Simulated Demo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{p.crop_name || "--"}</div>
                        <div className="text-xs text-slate-500">{p.booking_code || "--"}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{p.centre_name || "--"}</td>
                      <td className="px-4 py-3 font-semibold">{p.crop_quantity_quintals}</td>
                      <td className="px-4 py-3">₹{p.msp_reference_value.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 font-extrabold text-forest-700 dark:text-forest-400">
                        ₹{p.amount.toLocaleString("en-IN")}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};
