import React, { useEffect, useState } from "react";
import { Building2, IndianRupee, Sprout, Users } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { api, getErrorMessage } from "../../services/api";

interface GovDashboardData {
  data_source_label: string;
  total_registered_farmers: number;
  total_procurement_centres: number;
  total_bookings: number;
  total_procurement_quantity_quintals: number;
  total_completed_procurement: number;
  pending_payments_amount: number;
  pending_payments_count: number;
  centre_status_breakdown: Record<string, number>;
  district_stats: Array<{
    district: string;
    centres: number;
    bookings: number;
    procured_quintals: number;
  }>;
}

export const GovDashboard: React.FC = () => {
  const [data, setData] = useState<GovDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<GovDashboardData>("/government/dashboard")
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  return (
    <PortalLayout title="Government Officer Oversight">
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {data && (
          <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-forest-50 dark:bg-forest-950/40 text-forest-800 dark:text-forest-300 border border-forest-200 dark:border-forest-800">
                Data Source: {data.data_source_label.replace(/_/g, " ")}
              </span>
              <span className="text-xs text-slate-500">
                Centres: {data.centre_status_breakdown.OPERATIONAL} Operational •{" "}
                {data.centre_status_breakdown.DELAYED} Delayed •{" "}
                {data.centre_status_breakdown.UNAVAILABLE} Unavailable
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Registered Farmers</span>
                  <Users className="w-4 h-4 text-forest-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{data.total_registered_farmers}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Procurement Centres</span>
                  <Building2 className="w-4 h-4 text-forest-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{data.total_procurement_centres}</p>
                <p className="text-xs text-slate-500 mt-1">{data.total_bookings} total bookings</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Procured Volume</span>
                  <Sprout className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">
                  {data.total_procurement_quantity_quintals} Qtl
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {data.total_completed_procurement} lots completed
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Pending MSP Settlements</span>
                  <IndianRupee className="w-4 h-4 text-amber-500" />
                </div>
                <p className="text-2xl font-extrabold mt-2">
                  ₹{data.pending_payments_amount.toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {data.pending_payments_count} pending/processing (demo)
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
                District-wise Procurement Summary
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">District</th>
                      <th className="px-4 py-3">Active Mandis</th>
                      <th className="px-4 py-3">Bookings</th>
                      <th className="px-4 py-3">Procured (Quintals)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.district_stats.map((d) => (
                      <tr key={d.district}>
                        <td className="px-4 py-3 font-bold">{d.district}</td>
                        <td className="px-4 py-3">{d.centres}</td>
                        <td className="px-4 py-3">{d.bookings}</td>
                        <td className="px-4 py-3 font-semibold text-forest-700 dark:text-forest-400">
                          {d.procured_quintals} Qtl
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
};
