import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, Upload } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api, getErrorMessage } from "../../services/api";

interface AdapterConfig {
  portal_code: string;
  name: string;
  mode: string;
  enabled: boolean;
  connection_status: string;
  note: string;
}

interface SyncLog {
  id: number;
  source_portal: string;
  sync_mode: string;
  status: string;
  records_fetched: number;
  records_validated: number;
  records_imported: number;
  error_count: number;
  summary_message: string;
  synced_at: string;
}

const SAMPLE_IMPORT_JSON = JSON.stringify(
  [
    {
      external_ref_id: "EUP-MP-2026-99001",
      district: "Bhopal",
      centre_code: "MP-BPL-01",
      crop: "Wheat",
      procured_quintals: 420.5,
    },
  ],
  null,
  2
);

export const GovSyncPage: React.FC = () => {
  const [notice, setNotice] = useState("");
  const [adapters, setAdapters] = useState<AdapterConfig[]>([]);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [syncingPortal, setSyncingPortal] = useState<string | null>(null);
  const [importPortal, setImportPortal] = useState("MP_EUPARJAN");
  const [importJson, setImportJson] = useState(SAMPLE_IMPORT_JSON);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.get("/government/sync");
    setNotice(res.data.integration_notice);
    setAdapters(res.data.adapters);
    setLogs(res.data.sync_history);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const triggerSync = async (portalCode: string) => {
    setSyncingPortal(portalCode);
    setError(null);
    try {
      await api.post("/government/sync", { source_portal: portalCode });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSyncingPortal(null);
    }
  };

  const handleImportDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const parsed = JSON.parse(importJson);
      if (!Array.isArray(parsed)) throw new Error("Dataset must be a JSON array of records.");
      await api.post("/government/sync/import", {
        source_portal: importPortal,
        records: parsed,
      });
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Invalid JSON dataset."));
    }
  };

  return (
    <PortalLayout title="Government Portal Adapter Sync">
      <div className="space-y-6">
        {notice && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {adapters.map((ad) => (
            <div
              key={ad.portal_code}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-forest-700 dark:text-forest-400">
                    {ad.portal_code}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                    {ad.mode}
                  </span>
                </div>
                <h3 className="font-bold text-sm mt-2">{ad.name}</h3>
                <p className="text-xs text-slate-500 mt-1.5">{ad.note}</p>
              </div>
              <button
                disabled={syncingPortal === ad.portal_code}
                onClick={() => triggerSync(ad.portal_code)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncingPortal === ad.portal_code ? "animate-spin" : ""}`}
                />
                <span>
                  {syncingPortal === ad.portal_code ? "Syncing..." : "Run Sample Adapter Sync"}
                </span>
              </button>
            </div>
          ))}
        </div>

        {/* Custom Dataset Import */}
        <form
          onSubmit={handleImportDataset}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Upload className="w-4 h-4 text-forest-600" />
              <span>Import Validated Sample Reference Dataset (JSON)</span>
            </h3>
            <select
              value={importPortal}
              onChange={(e) => setImportPortal(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="MP_EUPARJAN">MP_EUPARJAN</option>
              <option value="CFPP">CFPP</option>
              <option value="STATE_PORTAL">STATE_PORTAL</option>
            </select>
          </div>
          <textarea
            rows={5}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold"
          >
            Validate & Import Records
          </button>
        </form>

        {/* Sync History */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
            Synchronization History
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Portal</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Imported / Fetched</th>
                  <th className="px-4 py-3">Summary</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-bold">{l.source_portal}</td>
                    <td className="px-4 py-3 text-xs">{l.sync_mode}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="px-4 py-3">
                      {l.records_imported}/{l.records_fetched}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {l.summary_message}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(l.synced_at).toLocaleString()}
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
