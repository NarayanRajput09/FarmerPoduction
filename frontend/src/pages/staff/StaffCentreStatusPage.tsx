import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { api, getErrorMessage } from "../../services/api";

export const StaffCentreStatusPage: React.FC = () => {
  const [centreName, setCentreName] = useState("");
  const [operationalStatus, setOperationalStatus] = useState("OPERATIONAL");
  const [equipmentStatus, setEquipmentStatus] = useState("READY");
  const [staffCount, setStaffCount] = useState("4");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get("/staff/dashboard").then((res) => {
      const c = res.data.centre;
      setCentreName(c.name);
      setOperationalStatus(c.operational_status);
      setEquipmentStatus(c.equipment_status);
      setStaffCount(String(c.staff_available_count));
      setNotes(c.operational_notes || "");
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await api.patch("/staff/centre-status", {
        operational_status: operationalStatus,
        equipment_status: equipmentStatus,
        staff_available_count: parseInt(staffCount, 10) || 0,
        operational_notes: notes,
      });
      setMsg("Centre operational status updated and broadcast to farmers.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title="Centre Status & Readiness Control">
      <div className="max-w-2xl space-y-5">
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Setting operational status to <b>DELAYED</b> or <b>UNAVAILABLE</b> automatically alerts
            farmers with active bookings today and updates Smart Centre Readiness to WAIT or
            RESCHEDULE.
          </span>
        </div>

        {msg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{msg}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-bold text-base">{centreName || "Assigned Procurement Centre"}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Operational Status</label>
              <select
                value={operationalStatus}
                onChange={(e) => setOperationalStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="OPERATIONAL">OPERATIONAL (GO)</option>
                <option value="DELAYED">DELAYED (WAIT)</option>
                <option value="UNAVAILABLE">UNAVAILABLE (RESCHEDULE)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Weighbridge / Equipment</label>
              <select
                value={equipmentStatus}
                onChange={(e) => setEquipmentStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="READY">READY</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="OFFLINE">OFFLINE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Active Staff Count</label>
            <input
              type="number"
              min="0"
              max="100"
              value={staffCount}
              onChange={(e) => setStaffCount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Operational Advisory Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Weighbridge #2 under calibration; expect 30-min turnaround."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold"
          >
            {saving ? "Updating..." : "Update & Broadcast Centre Status"}
          </button>
        </form>
      </div>
    </PortalLayout>
  );
};
