import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Search } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api, getErrorMessage } from "../../services/api";

interface StaffBookingItem {
  id: number;
  booking_code: string;
  farmer_name: string;
  farmer_mobile: string;
  farmer_village: string;
  crop_name: string;
  slot_label: string;
  booking_date: string;
  estimated_quantity_quintals: number;
  status: string;
  token_number?: string | null;
  procurement_id?: number | null;
  current_stage?: string | null;
  net_weight_quintals?: number | null;
  total_amount?: number | null;
  payment_status?: string | null;
}

export const StaffBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<StaffBookingItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<StaffBookingItem | null>(null);

  // Stage form state
  const [stage, setStage] = useState("WEIGHED");
  const [grossWeight, setGrossWeight] = useState("28.0");
  const [tareWeight, setTareWeight] = useState("4.0");
  const [slipNo, setSlipNo] = useState("");
  const [moisturePct, setMoisturePct] = useState("11.2");
  const [foreignMatterPct, setForeignMatterPct] = useState("0.4");
  const [damagedPct, setDamagedPct] = useState("0.6");
  const [grade, setGrade] = useState("FAQ");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const res = await api.get<StaffBookingItem[]>(`/staff/bookings${q}`);
      setBookings(res.data);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openStageModal = (item: StaffBookingItem) => {
    setActiveItem(item);
    const cur = item.current_stage || item.status;
    if (cur === "ARRIVED" || cur === "BOOKED") setStage("WEIGHED");
    else if (cur === "WEIGHED") setStage("QUALITY_CHECKED");
    else if (cur === "QUALITY_CHECKED") setStage("PROCUREMENT_COMPLETED");
    else if (cur === "PROCUREMENT_COMPLETED") setStage("PAYMENT_PROCESSING");
    else setStage("PAID");
    setGrossWeight(String((item.estimated_quantity_quintals || 20) + 4));
    setTareWeight("4.0");
  };

  const submitStageUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem?.procurement_id) return;
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = {
        stage,
        operational_notes: notes || undefined,
      };
      if (stage === "WEIGHED") {
        body.gross_weight_quintals = parseFloat(grossWeight);
        body.tare_weight_quintals = parseFloat(tareWeight);
        if (slipNo.trim()) body.weighbridge_slip_no = slipNo.trim();
      } else if (stage === "QUALITY_CHECKED") {
        body.moisture_pct = parseFloat(moisturePct);
        body.foreign_matter_pct = parseFloat(foreignMatterPct);
        body.damaged_grain_pct = parseFloat(damagedPct);
        body.grade = grade;
      } else if (stage === "PAID" || stage === "PAYMENT_PROCESSING") {
        body.payment_remarks = notes || "Processed by mandi staff (demo)";
      }
      await api.patch(`/staff/procurement/${activeItem.procurement_id}`, body);
      setActiveItem(null);
      await loadBookings();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout title="Bookings & Weighbridge Operations">
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by booking code, token (T-002), farmer name, or mobile..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <button
            onClick={loadBookings}
            className="px-4 py-2.5 rounded-xl bg-forest-700 text-white text-sm font-semibold"
          >
            Search
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading bookings...</div>
          ) : bookings.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">No bookings matched.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Booking / Token</th>
                    <th className="px-4 py-3">Farmer</th>
                    <th className="px-4 py-3">Crop & Est.</th>
                    <th className="px-4 py-3">Net Wt / MSP</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold">{b.booking_code}</div>
                        <div className="text-xs text-forest-700 dark:text-forest-400 font-bold">
                          {b.token_number || "--"} • {b.booking_date}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{b.farmer_name}</div>
                        <div className="text-xs text-slate-500">
                          {b.farmer_mobile} • {b.farmer_village}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{b.crop_name}</div>
                        <div className="text-xs text-slate-500">
                          Est: {b.estimated_quantity_quintals} Qtl
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{b.net_weight_quintals ? `${b.net_weight_quintals} Qtl` : "--"}</div>
                        <div className="text-xs text-slate-500">
                          {b.total_amount ? `₹${b.total_amount.toLocaleString("en-IN")}` : "--"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.current_stage || b.status} />
                      </td>
                      <td className="px-4 py-3">
                        {b.procurement_id && b.status !== "CANCELLED" ? (
                          <button
                            onClick={() => openStageModal(b)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Update Stage</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">--</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Stage Update Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={submitStageUpdate}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-bold text-base">
              Update Procurement — {activeItem.booking_code}
            </h3>
            <p className="text-xs text-slate-500">
              {activeItem.farmer_name} • {activeItem.crop_name}
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1">Next Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                <option value="WEIGHED">WEIGHED (Weighbridge Entry)</option>
                <option value="QUALITY_CHECKED">QUALITY_CHECKED (Moisture & Grade)</option>
                <option value="PROCUREMENT_COMPLETED">PROCUREMENT_COMPLETED</option>
                <option value="PAYMENT_PROCESSING">PAYMENT_PROCESSING (Demo DBT)</option>
                <option value="PAID">PAID (Settled Demo)</option>
              </select>
            </div>

            {stage === "WEIGHED" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Gross Weight (Qtl)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={grossWeight}
                    onChange={(e) => setGrossWeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tare Weight (Qtl)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={tareWeight}
                    onChange={(e) => setTareWeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Weighbridge Slip No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={slipNo}
                    onChange={(e) => setSlipNo(e.target.value)}
                    placeholder="Auto-generated if blank"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>
            )}

            {stage === "QUALITY_CHECKED" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Moisture (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={moisturePct}
                    onChange={(e) => setMoisturePct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Foreign Matter (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={foreignMatterPct}
                    onChange={(e) => setForeignMatterPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Damaged Grain (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={damagedPct}
                    onChange={(e) => setDamagedPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Grade</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="FAQ">FAQ</option>
                    <option value="GRADE_A">GRADE_A</option>
                    <option value="CONDITIONAL">CONDITIONAL</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Notes / Remarks</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional inspection or settlement note"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold"
              >
                {saving ? "Saving..." : "Save Stage"}
              </button>
            </div>
          </form>
        </div>
      )}
    </PortalLayout>
  );
};
