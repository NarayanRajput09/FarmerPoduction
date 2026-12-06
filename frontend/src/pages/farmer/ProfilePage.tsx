import React, { useState } from "react";
import { CheckCircle2, CreditCard, MapPin, ShieldCheck, Sprout, UserCheck } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { useApp } from "../../context/AppContext";
import { useAuth } from "../../context/AuthContext";
import { api, getErrorMessage } from "../../services/api";
import { User } from "../../types";

export const ProfilePage: React.FC = () => {
  const { user, setUserState } = useAuth();
  const { setLang, t } = useApp();

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    email: user?.email || "",
    state: user?.state || "",
    district: user?.district || "",
    village: user?.village || "",
    preferred_language: user?.preferred_language || "en",
    land_area_acres: String(user?.farmer_profile?.land_area_acres ?? "4.0"),
    primary_crops: user?.farmer_profile?.primary_crops || "",
    bank_account_last4: user?.farmer_profile?.bank_account_last4 || "",
    ifsc_code: user?.farmer_profile?.ifsc_code || "",
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initials = (user?.full_name || "KS")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await api.patch<User>("/farmer/profile", {
        full_name: form.full_name,
        email: form.email || undefined,
        state: form.state,
        district: form.district,
        village: form.village,
        preferred_language: form.preferred_language,
        land_area_acres: parseFloat(form.land_area_acres) || undefined,
        primary_crops: form.primary_crops || undefined,
        bank_account_last4: form.bank_account_last4 || undefined,
        ifsc_code: form.ifsc_code || undefined,
      });
      setUserState(res.data);
      setLang(res.data.preferred_language);
      setSavedMsg("Profile updated successfully.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title={t("profile")}>
      <div className="space-y-6">
        {/* Profile Hero Card */}
        <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-[#0b4f2d] via-[#136a3f] to-[#198754] text-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 text-white text-xl font-extrabold flex items-center justify-center shadow-md">
                {initials}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-extrabold">{user?.full_name}</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-400/25 border border-emerald-300/40 text-emerald-100">
                    {user?.farmer_profile?.farmer_code || "Farmer"}
                  </span>
                </div>
                <p className="text-xs text-emerald-100/90 mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {user?.village}, {user?.district}, {user?.state} • Mobile: {user?.mobile_number}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
              <div>
                <p className="text-[10px] uppercase text-emerald-200">Registry Verification</p>
                <p className="font-bold">
                  {user?.farmer_profile?.kyc_verification_status || "PENDING_AUTHORIZED_API"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Registered Land Holding</p>
              <p className="text-lg font-extrabold">
                {user?.farmer_profile?.land_area_acres ?? "--"} Acres
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Primary Crops</p>
              <p className="text-sm font-extrabold truncate">
                {user?.farmer_profile?.primary_crops || "--"}
              </p>
            </div>
          </div>
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Linked DBT Bank (Demo)</p>
              <p className="text-sm font-extrabold">
                {user?.farmer_profile?.bank_account_last4
                  ? `•••• ${user.farmer_profile.bank_account_last4} (${user.farmer_profile.ifsc_code || ""})`
                  : "Not added"}
              </p>
            </div>
          </div>
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 shadow-sm"
        >
          <div className="sm:col-span-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-bold text-sm">Personal, Farm & Settlement Details</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Privacy note: No Aadhaar numbers are collected or stored by KisanSlot.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Mobile Number</label>
            <input
              type="text"
              disabled
              value={user?.mobile_number || ""}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-sm text-slate-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Preferred Language</label>
            <select
              value={form.preferred_language}
              onChange={(e) =>
                setForm({ ...form, preferred_language: e.target.value as "en" | "hi" })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">State</label>
            <input
              type="text"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">District</label>
            <input
              type="text"
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Village</label>
            <input
              type="text"
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Land Area (Acres)</label>
            <input
              type="number"
              step="0.1"
              value={form.land_area_acres}
              onChange={(e) => setForm({ ...form, land_area_acres: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Primary Crops</label>
            <input
              type="text"
              value={form.primary_crops}
              onChange={(e) => setForm({ ...form, primary_crops: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Bank Account Last 4 Digits</label>
            <input
              type="text"
              maxLength={4}
              value={form.bank_account_last4}
              onChange={(e) => setForm({ ...form, bank_account_last4: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">IFSC Code</label>
            <input
              type="text"
              value={form.ifsc_code}
              onChange={(e) => setForm({ ...form, ifsc_code: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-sm font-semibold shadow-sm"
            >
              {saving ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
};
