import React, { useCallback, useEffect, useState } from "react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { api } from "../../services/api";

interface AuditLogItem {
  id: number;
  actor_name?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details_json?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [actionFilter, setActionFilter] = useState("");

  const load = useCallback(async () => {
    const q = actionFilter.trim() ? `?action=${encodeURIComponent(actionFilter.trim())}` : "";
    const res = await api.get<AuditLogItem[]>(`/admin/audit-logs${q}`);
    setLogs(res.data);
  }, [actionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <PortalLayout title="Security & Operational Audit Logs">
      <div className="space-y-4">
        <div className="flex gap-3">
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action (e.g. LOGIN, BOOKING, PROCUREMENT)..."
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-full sm:w-80"
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold">{l.actor_name || "System"}</span>{" "}
                      <span className="text-slate-400">({l.actor_role || "system"})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold text-forest-700 dark:text-forest-400">
                      {l.action}
                    </td>
                    <td className="px-4 py-2.5">
                      {l.entity_type} {l.entity_id ? `#${l.entity_id}` : ""}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 max-w-sm truncate">
                      {l.details_json || "--"}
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
