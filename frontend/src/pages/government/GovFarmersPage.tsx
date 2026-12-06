import React, { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api } from "../../services/api";

interface FarmerListItem {
  id: number;
  farmer_code?: string | null;
  full_name: string;
  mobile_number: string;
  state: string;
  district: string;
  village: string;
  land_area_acres?: number | null;
  primary_crops?: string | null;
  kyc_status: string;
  total_bookings: number;
  total_procured_quintals: number;
  is_active: boolean;
}

export const GovFarmersPage: React.FC = () => {
  const [items, setItems] = useState<FarmerListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("page_size", "15");
    if (search.trim()) params.set("search", search.trim());
    if (district.trim()) params.set("district", district.trim());
    const res = await api.get(`/government/farmers?${params.toString()}`);
    setItems(res.data.items);
    setTotal(res.data.total);
  }, [page, search, district]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <PortalLayout title="Registered Farmers Directory">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search name, mobile, or village..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <input
            type="text"
            value={district}
            onChange={(e) => {
              setPage(1);
              setDistrict(e.target.value);
            }}
            placeholder="District filter..."
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm sm:w-52"
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
            Total Farmers: {total} • Identity verification uses authorized registry adapter (no Aadhaar stored)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Farmer Code</th>
                  <th className="px-4 py-3">Name & Mobile</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Land / Crops</th>
                  <th className="px-4 py-3">KYC Registry Status</th>
                  <th className="px-4 py-3">Bookings / Procured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((f) => (
                  <tr key={f.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-forest-700 dark:text-forest-400">
                      {f.farmer_code || "--"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{f.full_name}</div>
                      <div className="text-xs text-slate-500">{f.mobile_number}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {f.village}, {f.district}, {f.state}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{f.land_area_acres ?? "--"} Acres</div>
                      <div className="text-slate-500">{f.primary_crops || "--"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={f.kyc_status} />
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {f.total_bookings} slots • {f.total_procured_quintals} Qtl
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span>Page {page}</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page * 15 >= total}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
