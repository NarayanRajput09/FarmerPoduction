import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, QrCode, RefreshCw, Ticket } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api, getErrorMessage } from "../../services/api";
import { getSocket } from "../../services/socket";

interface StaffQueueItem {
  id: number;
  booking_id: number;
  booking_code: string;
  farmer_name: string;
  farmer_mobile: string;
  crop_name: string;
  token_number: string;
  token_sequence: number;
  status: string;
  estimated_wait_minutes: number;
  procurement_id: number | null;
  current_stage: string;
}

interface StaffDashboardData {
  centre: {
    id: number;
    code: string;
    name: string;
    district: string;
    operational_status: string;
    equipment_status: string;
    staff_available_count: number;
    operational_notes?: string | null;
  };
  todays_bookings_count: number;
  farmers_arrived: number;
  pending_tokens: number;
  completed_procurement: number;
  current_serving_token: string | null;
  queue: StaffQueueItem[];
}

export const StaffDashboard: React.FC = () => {
  const [data, setData] = useState<StaffDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkInInput, setCheckInInput] = useState("");
  const [checkInMsg, setCheckInMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get<StaffDashboardData>("/staff/dashboard");
      setData(res.data);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!data?.centre?.id) return;
    const socket = getSocket();
    socket.emit("join_centre", { centre_id: data.centre.id });
    const handler = () => loadDashboard();
    socket.on("queue_updated", handler);
    socket.on("centre_status_updated", handler);
    return () => {
      socket.off("queue_updated", handler);
      socket.off("centre_status_updated", handler);
    };
  }, [data?.centre?.id, loadDashboard]);

  const handleArrivalCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = checkInInput.trim();
    if (!raw) return;
    setError(null);
    setCheckInMsg(null);
    try {
      const payload = raw.startsWith("{")
        ? { qr_payload: raw }
        : raw.toUpperCase().startsWith("T-")
        ? { token_number: raw.toUpperCase() }
        : { booking_code: raw };
      const res = await api.post("/staff/arrivals", payload);
      setCheckInMsg(
        `Checked in ${res.data.farmer_name} (${res.data.booking_code}) • Token ${
          res.data.token_number || "--"
        }`
      );
      setCheckInInput("");
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const updateQueueStatus = async (queueId: number, status: string) => {
    setBusyId(queueId);
    try {
      await api.patch(`/staff/queue/${queueId}`, { status });
      await loadDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PortalLayout title="Centre Staff Operations">
      <div className="space-y-6">
        {data && (
          <div className="rounded-2xl bg-gradient-to-r from-forest-800 to-forest-700 text-white p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-forest-200 font-semibold uppercase">
                {data.centre.code} • {data.centre.district}
              </p>
              <h2 className="text-xl font-extrabold mt-0.5">{data.centre.name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <StatusBadge status={data.centre.operational_status} />
                <StatusBadge status={data.centre.equipment_status} />
                <span className="text-xs text-forest-100">
                  Staff on duty: {data.centre.staff_available_count}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-white/15 px-4 py-2.5 text-center">
                <p className="text-[10px] uppercase text-forest-100">Serving Token</p>
                <p className="text-xl font-extrabold">{data.current_serving_token || "--"}</p>
              </div>
              <button
                onClick={loadDashboard}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25"
                title="Refresh"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {checkInMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{checkInMsg}</span>
          </div>
        )}

        {/* Arrival QR / Token Check-in */}
        <form
          onSubmit={handleArrivalCheckIn}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
        >
          <h3 className="text-sm font-bold flex items-center gap-2 mb-3">
            <QrCode className="w-4 h-4 text-forest-600" />
            <span>Gate Arrival Check-In (Booking Code / Token / QR JSON Payload)</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={checkInInput}
              onChange={(e) => setCheckInInput(e.target.value)}
              placeholder='Enter T-002, KSB-2026...-B102, or paste {"booking_code":...}'
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold shrink-0"
            >
              Mark Farmer Arrived
            </button>
          </div>
        </form>

        {data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Today's Bookings</p>
                <p className="text-2xl font-extrabold mt-1">{data.todays_bookings_count}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Farmers Arrived</p>
                <p className="text-2xl font-extrabold mt-1 text-indigo-600 dark:text-indigo-400">
                  {data.farmers_arrived}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Pending in Queue</p>
                <p className="text-2xl font-extrabold mt-1 text-amber-600 dark:text-amber-400">
                  {data.pending_tokens}
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500">Completed Today</p>
                <p className="text-2xl font-extrabold mt-1 text-emerald-600 dark:text-emerald-400">
                  {data.completed_procurement}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-bold text-sm">
                <Ticket className="w-4 h-4 text-forest-600" />
                <span>Live Mandi Queue Control</span>
              </div>
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading queue...</div>
              ) : data.queue.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No queue entries today.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3">Token</th>
                        <th className="px-4 py-3">Farmer</th>
                        <th className="px-4 py-3">Crop</th>
                        <th className="px-4 py-3">Queue Status</th>
                        <th className="px-4 py-3">Procurement Stage</th>
                        <th className="px-4 py-3">Queue Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.queue.map((q) => (
                        <tr key={q.id}>
                          <td className="px-4 py-3 font-extrabold text-forest-700 dark:text-forest-400">
                            <div>{q.token_number}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {q.booking_code}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold">{q.farmer_name}</div>
                            <div className="text-xs text-slate-500">{q.farmer_mobile}</div>
                          </td>
                          <td className="px-4 py-3">{q.crop_name}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={q.status} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={q.current_stage} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {["CALLED", "SERVING", "COMPLETED", "SKIPPED"].map((st) => (
                                <button
                                  key={st}
                                  disabled={busyId === q.id || q.status === st}
                                  onClick={() => updateQueueStatus(q.id, st)}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-forest-50 dark:hover:bg-forest-950/40 disabled:opacity-40"
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
};
