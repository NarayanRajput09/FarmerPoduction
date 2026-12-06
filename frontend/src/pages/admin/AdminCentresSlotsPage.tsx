import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api, getErrorMessage } from "../../services/api";
import { ProcurementCentre } from "../../types";

interface AdminSlotItem {
  id: number;
  centre_id: number;
  centre_name: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  slot_label: string;
  max_capacity: number;
  booked_count: number;
  max_quantity_quintals: number;
  booked_quantity_quintals: number;
  is_active: boolean;
}

export const AdminCentresSlotsPage: React.FC = () => {
  const [centres, setCentres] = useState<ProcurementCentre[]>([]);
  const [slots, setSlots] = useState<AdminSlotItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [centreForm, setCentreForm] = useState({
    code: "",
    name: "",
    name_hi: "",
    state: "Madhya Pradesh",
    district: "",
    address: "",
    latitude: "23.25",
    longitude: "77.41",
    daily_capacity_slots: "30",
    daily_capacity_quintals: "1200",
  });

  const [slotForm, setSlotForm] = useState({
    centre_id: "",
    slot_date: new Date().toISOString().split("T")[0],
    start_time: "17:00",
    end_time: "18:30",
    slot_label: "Evening Window (17:00 - 18:30)",
    max_capacity: "10",
    max_quantity_quintals: "300",
  });

  const load = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      api.get<ProcurementCentre[]>("/admin/centres"),
      api.get<AdminSlotItem[]>("/admin/slots"),
    ]);
    setCentres(cRes.data);
    setSlots(sRes.data);
    if (cRes.data.length > 0 && !slotForm.centre_id) {
      setSlotForm((prev) => ({ ...prev, centre_id: String(cRes.data[0].id) }));
    }
  }, [slotForm.centre_id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateCentre = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/admin/centres", {
        ...centreForm,
        latitude: parseFloat(centreForm.latitude),
        longitude: parseFloat(centreForm.longitude),
        daily_capacity_slots: parseInt(centreForm.daily_capacity_slots, 10),
        daily_capacity_quintals: parseFloat(centreForm.daily_capacity_quintals),
      });
      setCentreForm({
        code: "",
        name: "",
        name_hi: "",
        state: "Madhya Pradesh",
        district: "",
        address: "",
        latitude: "23.25",
        longitude: "77.41",
        daily_capacity_slots: "30",
        daily_capacity_quintals: "1200",
      });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/admin/slots", {
        centre_id: Number(slotForm.centre_id),
        slot_date: slotForm.slot_date,
        start_time: slotForm.start_time,
        end_time: slotForm.end_time,
        slot_label: slotForm.slot_label,
        max_capacity: parseInt(slotForm.max_capacity, 10),
        max_quantity_quintals: parseFloat(slotForm.max_quantity_quintals),
      });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <PortalLayout title="Centres & Slot Schedule Configuration">
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Centre */}
          <form
            onSubmit={handleCreateCentre}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm"
          >
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-forest-600" />
              <span>Add Procurement Centre</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Code (e.g. MP-UJN-01)"
                value={centreForm.code}
                onChange={(e) => setCentreForm({ ...centreForm, code: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="District"
                value={centreForm.district}
                onChange={(e) => setCentreForm({ ...centreForm, district: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Centre Name (EN)"
                value={centreForm.name}
                onChange={(e) => setCentreForm({ ...centreForm, name: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Centre Name (HI)"
                value={centreForm.name_hi}
                onChange={(e) => setCentreForm({ ...centreForm, name_hi: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Address"
                value={centreForm.address}
                onChange={(e) => setCentreForm({ ...centreForm, address: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                type="number"
                step="0.0001"
                placeholder="Latitude"
                value={centreForm.latitude}
                onChange={(e) => setCentreForm({ ...centreForm, latitude: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                type="number"
                step="0.0001"
                placeholder="Longitude"
                value={centreForm.longitude}
                onChange={(e) => setCentreForm({ ...centreForm, longitude: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold"
            >
              Create Centre
            </button>
          </form>

          {/* Create Slot */}
          <form
            onSubmit={handleCreateSlot}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm"
          >
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-forest-600" />
              <span>Add Slot Schedule</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={slotForm.centre_id}
                onChange={(e) => setSlotForm({ ...slotForm, centre_id: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                {centres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={slotForm.slot_date}
                onChange={(e) => setSlotForm({ ...slotForm, slot_date: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Label"
                value={slotForm.slot_label}
                onChange={(e) => setSlotForm({ ...slotForm, slot_label: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Start (HH:MM)"
                value={slotForm.start_time}
                onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="End (HH:MM)"
                value={slotForm.end_time}
                onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="number"
                required
                placeholder="Max Slots"
                value={slotForm.max_capacity}
                onChange={(e) => setSlotForm({ ...slotForm, max_capacity: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="number"
                required
                placeholder="Max Quintals"
                value={slotForm.max_quantity_quintals}
                onChange={(e) =>
                  setSlotForm({ ...slotForm, max_quantity_quintals: e.target.value })
                }
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold"
            >
              Add Slot Window
            </button>
          </form>
        </div>

        {/* Centres Table */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
            Configured Procurement Centres ({centres.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">District</th>
                  <th className="px-4 py-3">Daily Capacity</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {centres.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
                    <td className="px-4 py-3 font-semibold">{c.name}</td>
                    <td className="px-4 py-3">{c.district}</td>
                    <td className="px-4 py-3">
                      {c.daily_capacity_slots} slots • {c.daily_capacity_quintals} Qtl
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.operational_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Slots Table */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
            Recent & Upcoming Slot Windows ({slots.length})
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase sticky top-0">
                <tr>
                  <th className="px-4 py-3">Centre</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Window</th>
                  <th className="px-4 py-3">Booked / Max</th>
                  <th className="px-4 py-3">Qty Booked / Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {slots.slice(0, 30).map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5 font-semibold">{s.centre_name}</td>
                    <td className="px-4 py-2.5">{s.slot_date}</td>
                    <td className="px-4 py-2.5">
                      {s.start_time} - {s.end_time}
                    </td>
                    <td className="px-4 py-2.5">
                      {s.booked_count} / {s.max_capacity}
                    </td>
                    <td className="px-4 py-2.5">
                      {s.booked_quantity_quintals} / {s.max_quantity_quintals} Qtl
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
