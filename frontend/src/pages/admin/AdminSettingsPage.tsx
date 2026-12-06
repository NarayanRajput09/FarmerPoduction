import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { api } from "../../services/api";

interface TemplateItem {
  id: number;
  code: string;
  name: string;
  channel: string;
  subject_en: string;
  subject_hi: string;
  body_en: string;
  body_hi: string;
  is_active: boolean;
}

interface SettingItem {
  id: number;
  key: string;
  value: string;
  description?: string | null;
}

export const AdminSettingsPage: React.FC = () => {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [settingsList, setSettingsList] = useState<SettingItem[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [tRes, sRes] = await Promise.all([
      api.get<TemplateItem[]>("/admin/templates"),
      api.get<SettingItem[]>("/admin/settings"),
    ]);
    setTemplates(tRes.data);
    setSettingsList(sRes.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveSetting = async (item: SettingItem) => {
    await api.put("/admin/settings", {
      key: item.key,
      value: item.value,
      description: item.description,
    });
    setSavedMsg(`Updated setting ${item.key}`);
  };

  const saveTemplate = async (tmpl: TemplateItem) => {
    await api.put(`/admin/templates/${tmpl.id}`, {
      subject_en: tmpl.subject_en,
      subject_hi: tmpl.subject_hi,
      body_en: tmpl.body_en,
      body_hi: tmpl.body_hi,
      is_active: tmpl.is_active,
    });
    setSavedMsg(`Updated template ${tmpl.code}`);
  };

  return (
    <PortalLayout title="Notification Templates & System Settings">
      <div className="space-y-6">
        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="font-bold text-sm">System Configuration Parameters</h3>
          <div className="space-y-3">
            {settingsList.map((s) => (
              <div
                key={s.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
              >
                <div>
                  <p className="font-mono text-xs font-bold">{s.key}</p>
                  <p className="text-xs text-slate-500">{s.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={s.value}
                    onChange={(e) =>
                      setSettingsList((prev) =>
                        prev.map((x) => (x.key === s.key ? { ...x, value: e.target.value } : x))
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs w-32"
                  />
                  <button
                    onClick={() => saveSetting(s)}
                    className="px-3 py-1.5 rounded-xl bg-forest-700 text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="font-bold text-sm">Bilingual Notification Templates</h3>
          <div className="space-y-4">
            {templates.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">
                    {t.code} ({t.channel})
                  </span>
                  <button
                    onClick={() => saveTemplate(t)}
                    className="px-3 py-1 rounded-lg bg-forest-700 text-white text-xs font-semibold"
                  >
                    Save Template
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={t.subject_en}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x) => (x.id === t.id ? { ...x, subject_en: e.target.value } : x))
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <input
                    value={t.subject_hi}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x) => (x.id === t.id ? { ...x, subject_hi: e.target.value } : x))
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={t.body_en}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x) => (x.id === t.id ? { ...x, body_en: e.target.value } : x))
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={t.body_hi}
                    onChange={(e) =>
                      setTemplates((prev) =>
                        prev.map((x) => (x.id === t.id ? { ...x, body_hi: e.target.value } : x))
                      )
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
