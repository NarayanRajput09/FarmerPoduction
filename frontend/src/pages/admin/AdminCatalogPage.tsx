import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { api, getErrorMessage } from "../../services/api";
import { Crop } from "../../types";

interface SeasonItem {
  id: number;
  name: string;
  name_hi: string;
  season_type: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export const AdminCatalogPage: React.FC = () => {
  const [crops, setCrops] = useState<Crop[]>([]);
  const [seasons, setSeasons] = useState<SeasonItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [cropForm, setCropForm] = useState({
    code: "",
    name: "",
    name_hi: "",
    category: "RABI_CEREAL",
    msp_per_quintal: "2500",
    moisture_limit_pct: "12.0",
  });

  const [seasonForm, setSeasonForm] = useState({
    name: "",
    name_hi: "",
    season_type: "KHARIF",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 90 * 86400000).toISOString().split("T")[0],
  });

  const load = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      api.get<Crop[]>("/admin/crops"),
      api.get<SeasonItem[]>("/admin/seasons"),
    ]);
    setCrops(cRes.data);
    setSeasons(sRes.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/admin/crops", {
        ...cropForm,
        msp_per_quintal: parseFloat(cropForm.msp_per_quintal),
        moisture_limit_pct: parseFloat(cropForm.moisture_limit_pct),
      });
      setCropForm({
        code: "",
        name: "",
        name_hi: "",
        category: "RABI_CEREAL",
        msp_per_quintal: "2500",
        moisture_limit_pct: "12.0",
      });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAddSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/admin/seasons", seasonForm);
      setSeasonForm({ ...seasonForm, name: "", name_hi: "" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <PortalLayout title="Crops, MSP Rates & Procurement Seasons">
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddCrop}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-forest-600" />
              <span>Add Crop & MSP Rate</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Code (e.g. MOONG)"
                value={cropForm.code}
                onChange={(e) => setCropForm({ ...cropForm, code: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Category (e.g. PULSE)"
                value={cropForm.category}
                onChange={(e) => setCropForm({ ...cropForm, category: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Crop Name (EN)"
                value={cropForm.name}
                onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Crop Name (HI)"
                value={cropForm.name_hi}
                onChange={(e) => setCropForm({ ...cropForm, name_hi: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                type="number"
                placeholder="MSP (INR/Qtl)"
                value={cropForm.msp_per_quintal}
                onChange={(e) => setCropForm({ ...cropForm, msp_per_quintal: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                type="number"
                step="0.5"
                placeholder="Moisture Limit %"
                value={cropForm.moisture_limit_pct}
                onChange={(e) =>
                  setCropForm({ ...cropForm, moisture_limit_pct: e.target.value })
                }
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold"
            >
              Add Crop
            </button>
          </form>

          <form
            onSubmit={handleAddSeason}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-forest-600" />
              <span>Add Procurement Season</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Season Name (EN)"
                value={seasonForm.name}
                onChange={(e) => setSeasonForm({ ...seasonForm, name: e.target.value })}
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                required
                placeholder="Season Name (HI)"
                value={seasonForm.name_hi}
                onChange={(e) => setSeasonForm({ ...seasonForm, name_hi: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <select
                value={seasonForm.season_type}
                onChange={(e) => setSeasonForm({ ...seasonForm, season_type: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="RABI">RABI</option>
                <option value="KHARIF">KHARIF</option>
                <option value="ZAID">ZAID</option>
              </select>
              <input
                type="date"
                required
                value={seasonForm.start_date}
                onChange={(e) => setSeasonForm({ ...seasonForm, start_date: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <input
                type="date"
                required
                value={seasonForm.end_date}
                onChange={(e) => setSeasonForm({ ...seasonForm, end_date: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold"
            >
              Add Season
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
              Crops Catalog ({crops.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {crops.map((c) => (
                <div key={c.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">
                      {c.name} ({c.name_hi})
                    </p>
                    <p className="text-slate-500">
                      {c.code} • Max Moisture {c.moisture_limit_pct}%
                    </p>
                  </div>
                  <span className="font-extrabold text-forest-700 dark:text-forest-400">
                    ₹{c.msp_per_quintal}/Qtl
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
              Procurement Seasons ({seasons.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {seasons.map((s) => (
                <div key={s.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold">{s.name}</p>
                    <p className="text-slate-500">
                      {s.start_date} to {s.end_date}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-forest-50 dark:bg-forest-900/40 text-forest-700 dark:text-forest-300 font-bold">
                    {s.season_type}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
