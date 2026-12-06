import React, { useCallback, useEffect, useState } from "react";
import { ListOrdered, RefreshCw, Ticket } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { useApp } from "../../context/AppContext";
import { api } from "../../services/api";
import { getSocket } from "../../services/socket";
import { ProcurementCentre } from "../../types";

interface QueueEntryItem {
  id: number;
  booking_id: number;
  booking_code: string;
  farmer_name: string;
  crop_name: string;
  token_number: string;
  token_sequence: number;
  status: string;
  estimated_wait_minutes: number;
  queue_position: number;
}

interface CentreQueueResponse {
  centre_id: number;
  centre_name: string;
  operational_status: string;
  current_serving_token: string | null;
  waiting_count: number;
  entries: QueueEntryItem[];
}

export const LiveQueuePage: React.FC = () => {
  const { t } = useApp();
  const [centres, setCentres] = useState<ProcurementCentre[]>([]);
  const [selectedCentreId, setSelectedCentreId] = useState<number | null>(null);
  const [queueData, setQueueData] = useState<CentreQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<ProcurementCentre[]>("/centres").then((res) => {
      setCentres(res.data);
      if (res.data.length > 0) setSelectedCentreId(res.data[0].id);
    });
  }, []);

  const loadQueue = useCallback(async () => {
    if (!selectedCentreId) return;
    setLoading(true);
    try {
      const res = await api.get<CentreQueueResponse>(`/centres/${selectedCentreId}/queue`);
      setQueueData(res.data);
    } finally {
      setLoading(false);
    }
  }, [selectedCentreId]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!selectedCentreId) return;
    const socket = getSocket();
    socket.emit("join_centre", { centre_id: selectedCentreId });
    const handler = () => loadQueue();
    socket.on("queue_updated", handler);
    socket.on("centre_status_updated", handler);
    return () => {
      socket.off("queue_updated", handler);
      socket.off("centre_status_updated", handler);
    };
  }, [selectedCentreId, loadQueue]);

  return (
    <PortalLayout title={t("liveQueue")}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={selectedCentreId ?? ""}
            onChange={(e) => setSelectedCentreId(Number(e.target.value))}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
          >
            {centres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.district})
              </option>
            ))}
          </select>

          <button
            onClick={loadQueue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Queue</span>
          </button>
        </div>

        {queueData && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-forest-700 text-white p-5">
                <p className="text-xs text-forest-200 uppercase font-semibold">
                  Currently Serving Token
                </p>
                <p className="text-3xl font-extrabold mt-2 flex items-center gap-2">
                  <Ticket className="w-6 h-6" />
                  <span>{queueData.current_serving_token || "--"}</span>
                </p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <p className="text-xs text-slate-500 uppercase font-semibold">Waiting Farmers</p>
                <p className="text-3xl font-extrabold mt-2">{queueData.waiting_count}</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <p className="text-xs text-slate-500 uppercase font-semibold">Centre Status</p>
                <div className="mt-3">
                  <StatusBadge status={queueData.operational_status} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 font-bold text-sm">
                <ListOrdered className="w-4 h-4 text-forest-600" />
                <span>Today's Token Queue — {queueData.centre_name}</span>
              </div>
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading queue...</div>
              ) : queueData.entries.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No tokens in queue for today.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3">Token</th>
                        <th className="px-4 py-3">Booking</th>
                        <th className="px-4 py-3">Farmer</th>
                        <th className="px-4 py-3">Crop</th>
                        <th className="px-4 py-3">Position</th>
                        <th className="px-4 py-3">Est. Wait</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {queueData.entries.map((e) => (
                        <tr key={e.id}>
                          <td className="px-4 py-3 font-extrabold text-forest-700 dark:text-forest-400">
                            {e.token_number}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{e.booking_code}</td>
                          <td className="px-4 py-3 font-medium">{e.farmer_name}</td>
                          <td className="px-4 py-3">{e.crop_name}</td>
                          <td className="px-4 py-3">
                            {e.queue_position > 0 ? `#${e.queue_position}` : "--"}
                          </td>
                          <td className="px-4 py-3">{e.estimated_wait_minutes} min</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={e.status} />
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
