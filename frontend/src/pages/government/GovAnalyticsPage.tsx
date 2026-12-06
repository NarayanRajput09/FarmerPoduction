import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api } from "../../services/api";

interface AnalyticsData {
  procurement_trends: Array<{ date: string; bookings: number; completed: number; quantity: number }>;
  crop_distribution: Array<{ crop: string; quantity: number }>;
  centre_performance: Array<{
    centre: string;
    district: string;
    bookings: number;
    completed: number;
    avg_wait_minutes: number;
    completion_rate_pct: number;
  }>;
  kpis: {
    booking_completion_rate_pct: number;
    avg_queue_wait_minutes: number;
    total_farmers: number;
    payment_summary: Record<string, number>;
  };
}

interface ReportData {
  total_records: number;
  total_quantity_quintals: number;
  total_msp_amount: number;
  rows: Array<{
    booking_code: string;
    booking_date: string;
    district: string;
    centre_name: string;
    farmer_name: string;
    crop_name: string;
    quantity_quintals: number;
    msp_rate: number;
    msp_amount: number;
    procurement_stage: string;
    payment_status: string;
  }>;
}

const CHART_COLORS = ["#15643e", "#289c61", "#f97316", "#0284c7", "#7c3aed"];

export const GovAnalyticsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [reports, setReports] = useState<ReportData | null>(null);
  const [districtFilter, setDistrictFilter] = useState("");

  const loadData = useCallback(async () => {
    const q = districtFilter.trim()
      ? `?district=${encodeURIComponent(districtFilter.trim())}`
      : "";
    const [aRes, rRes] = await Promise.all([
      api.get<AnalyticsData>("/government/analytics"),
      api.get<ReportData>(`/government/reports${q}`),
    ]);
    setAnalytics(aRes.data);
    setReports(rRes.data);
  }, [districtFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadCsv = async () => {
    const params = new URLSearchParams();
    params.set("format", "csv");
    if (districtFilter.trim()) params.set("district", districtFilter.trim());
    const res = await api.get(`/government/reports?${params.toString()}`, {
      responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "kisanslot_procurement_report.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <PortalLayout title="Procurement Analytics & Reports">
      <div className="space-y-6">
        {analytics && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <p className="text-xs text-slate-500">Booking Completion Rate</p>
                <p className="text-2xl font-extrabold mt-1">
                  {analytics.kpis.booking_completion_rate_pct}%
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <p className="text-xs text-slate-500">Avg. Queue Wait Time</p>
                <p className="text-2xl font-extrabold mt-1">
                  {analytics.kpis.avg_queue_wait_minutes} min
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <p className="text-xs text-slate-500">Demo MSP Paid Total</p>
                <p className="text-2xl font-extrabold mt-1 text-forest-700 dark:text-forest-400">
                  ₹{(analytics.kpis.payment_summary.PAID || 0).toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <h3 className="font-bold text-sm mb-4">Daily Procurement Volume (Quintals)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.procurement_trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="quantity" fill="#15643e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <h3 className="font-bold text-sm mb-4">Crop-wise Share (Quintals)</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.crop_distribution}
                        dataKey="quantity"
                        nameKey="crop"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {analytics.crop_distribution.map((_entry, idx) => (
                          <Cell
                            key={idx}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Reports & CSV Export */}
        {reports && (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm">Detailed Procurement Ledger</h3>
                <p className="text-xs text-slate-500">
                  {reports.total_records} records • {reports.total_quantity_quintals} Qtl • ₹
                  {reports.total_msp_amount.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  placeholder="Filter district..."
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <button
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Centre</th>
                    <th className="px-4 py-3">Farmer</th>
                    <th className="px-4 py-3">Crop</th>
                    <th className="px-4 py-3">Qty (Qtl)</th>
                    <th className="px-4 py-3">MSP Value</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reports.rows.map((r) => (
                    <tr key={r.booking_code}>
                      <td className="px-4 py-2.5 font-mono font-bold">{r.booking_code}</td>
                      <td className="px-4 py-2.5">{r.booking_date}</td>
                      <td className="px-4 py-2.5">
                        {r.centre_name} ({r.district})
                      </td>
                      <td className="px-4 py-2.5">{r.farmer_name}</td>
                      <td className="px-4 py-2.5">{r.crop_name}</td>
                      <td className="px-4 py-2.5 font-semibold">{r.quantity_quintals}</td>
                      <td className="px-4 py-2.5">₹{r.msp_amount.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={r.procurement_stage} />
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={r.payment_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
};
