import React, { useCallback, useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import { NotificationItem } from "../../types";

export const NotificationsPage: React.FC = () => {
  const { lang, t } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get<NotificationItem[]>("/farmer/notifications");
      setItems(res.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await api.patch(`/farmer/notifications/${id}/read`);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <PortalLayout title={t("notifications")}>
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="h-32 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
            You have no notifications.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read
                  ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  : "bg-forest-50/70 dark:bg-forest-950/30 border-forest-200 dark:border-forest-800"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-forest-100 dark:bg-forest-900/50 text-forest-700 dark:text-forest-300 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm">
                      {lang === "hi" ? n.title_hi : n.title}
                    </h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {n.category} • {n.channel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {lang === "hi" ? n.message_hi : n.message}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-700 text-white text-xs font-semibold shrink-0 self-start sm:self-center"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark Read</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </PortalLayout>
  );
};
