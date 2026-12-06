import React, { useCallback, useEffect, useState } from "react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api } from "../../services/api";

interface StaffReport {
  centre_id: number;
  date: string;
  total_bookings: number;
  completed_count: number;
  total_procured_quintals: number;
  total_msp_amount: number;
  records: Array<{
    id: number;
    booking_code: string;
    farmer_name: string;
    crop_name: string;
    estimated_quantity_quintals: number;
    net_weight_quintals?: number | null;
    total_amount?: number | null;
    status: string;
  }>;
}

export const StaffReportsPage: React.FC = () => {
  const [reportDate, setReportDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [report, setReport] = useState<StaffReport | null>(null);

  const load = useCallback(async () => {
    const res = await api.get<StaffReport>(`/staff/reports?report_date=${reportDate}`);
    setReport(res.data);
  }, [reportDate]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <PortalLayout title="Centre Daily Procurement Report">
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold">Report Date:</label>
          <input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>

        {report && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Total Bookings</p>
                <p className="text-2xl font-extrabold mt-1">{report.total_bookings}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Completed</p>
                <p className="text-2xl font-extrabold mt-1 text-emerald-600">
                  {report.completed_count}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Procured (Quintals)</p>
                <p className="text-2xl font-extrabold mt-1">{report.total_procured_quintals}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">MSP Value</p>
                <p className="text-2xl font-extrabold mt-1 text-forest-700 dark:text-forest-400">
                  ₹{report.total_msp_amount.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Booking Code</th>
                      <th className="px-4 py-3">Farmer</th>
                      <th className="px-4 py-3">Crop</th>
                      <th className="px-4 py-3">Net Qty</th>
                      <th className="px-4 py-3">MSP Amount</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.records.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono text-xs">{r.booking_code}</td>
                        <td className="px-4 py-3 font-medium">{r.farmer_name}</td>
                        <td className="px-4 py-3">{r.crop_name}</td>
                        <td className="px-4 py-3">
                          {r.net_weight_quintals ?? r.estimated_quantity_quintals} Qtl
                        </td>
                        <td className="px-4 py-3">
                          {r.total_amount ? `₹${r.total_amount.toLocaleString("en-IN")}` : "--"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                    {report.records.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          No records for {report.date}.
                        </td>
                      </tr>
                    )}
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
