import React, { useEffect, useState } from "react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { CentreMap } from "../../components/common/CentreMap";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api } from "../../services/api";
import { ProcurementCentre } from "../../types";

interface MonitoredCentre {
  id: number;
  code: string;
  name: string;
  state: string;
  district: string;
  latitude: number;
  longitude: number;
  daily_capacity_slots: number;
  daily_capacity_quintals: number;
  operational_status: "OPERATIONAL" | "DELAYED" | "UNAVAILABLE";
  equipment_status: "READY" | "MAINTENANCE" | "OFFLINE";
  staff_available_count: number;
  pending_queue_count: number;
  today_bookings: number;
  completed_today: number;
  operational_notes?: string | null;
}

export const GovCentresPage: React.FC = () => {
  const [centres, setCentres] = useState<MonitoredCentre[]>([]);
  const [districtFilter, setDistrictFilter] = useState("");

  useEffect(() => {
    const q = districtFilter.trim() ? `?district=${encodeURIComponent(districtFilter.trim())}` : "";
    api.get<MonitoredCentre[]>(`/government/centres${q}`).then((res) => setCentres(res.data));
  }, [districtFilter]);

  const mapCentres: ProcurementCentre[] = centres.map((c) => ({
    ...c,
    name_hi: c.name,
    address: `${c.district}, ${c.state}`,
    open_time: "08:00",
    close_time: "18:00",
    is_active: true,
  }));

  return (
    <PortalLayout title="State Procurement Centre Monitor">
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            placeholder="Filter by district (e.g. Bhopal, Sehore)..."
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-full sm:w-72"
          />
        </div>

        <CentreMap centres={mapCentres} heightClass="h-80" />

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Centre</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Equipment</th>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-4 py-3">Pending Queue</th>
                  <th className="px-4 py-3">Today Bookings</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {centres.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold">{c.name}</div>
                      <div className="text-xs text-slate-500">
                        {c.code} • {c.district}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.operational_status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.equipment_status} />
                    </td>
                    <td className="px-4 py-3">{c.staff_available_count}</td>
                    <td className="px-4 py-3 font-bold">{c.pending_queue_count}</td>
                    <td className="px-4 py-3">
                      {c.today_bookings} ({c.completed_today} done)
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-xs">
                      {c.operational_notes || "--"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
