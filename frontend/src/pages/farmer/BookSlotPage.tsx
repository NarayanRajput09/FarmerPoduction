import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, CheckCircle2, CloudOff, MapPin, Sparkles, Sprout } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { CentreMap } from "../../components/common/CentreMap";
import { ReadinessCard } from "../../components/common/ReadinessCard";
import { StatusBadge } from "../../components/common/StatusBadge";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import {
  loadOfflineDrafts,
  OfflineBookingDraft,
  removeOfflineDraft,
  saveOfflineDraft,
} from "../../services/offlineQueue";
import { CentreReadiness, Crop, ProcurementCentre, SlotAvailability } from "../../types";

function getNextDates(days = 7): string[] {
  const list: string[] = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    list.push(d.toISOString().split("T")[0]);
  }
  return list;
}

export const BookSlotPage: React.FC = () => {
  const { lang, isOnline, t } = useApp();
  const navigate = useNavigate();

  const [centres, setCentres] = useState<ProcurementCentre[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [selectedCentreId, setSelectedCentreId] = useState<number | null>(null);
  const [selectedCropId, setSelectedCropId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getNextDates(1)[0]);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [readiness, setReadiness] = useState<CentreReadiness | null>(null);
  const [quantity, setQuantity] = useState<string>("20");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<OfflineBookingDraft[]>(() => loadOfflineDrafts());

  const dateOptions = getNextDates(7);

  useEffect(() => {
    Promise.all([
      api.get<ProcurementCentre[]>("/centres"),
      api.get<Crop[]>("/crops"),
    ])
      .then(([cRes, crRes]) => {
        setCentres(cRes.data);
        setCrops(crRes.data);
        if (cRes.data.length > 0) setSelectedCentreId(cRes.data[0].id);
        if (crRes.data.length > 0) setSelectedCropId(crRes.data[0].id);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  useEffect(() => {
    if (!selectedCentreId) return;
    setSelectedSlotId(null);
    Promise.all([
      api.get<SlotAvailability[]>(
        `/centres/${selectedCentreId}/availability?slot_date=${selectedDate}`
      ),
      api.get<CentreReadiness>(
        `/centres/${selectedCentreId}/readiness?target_date=${selectedDate}`
      ),
    ])
      .then(([sRes, rRes]) => {
        setSlots(sRes.data);
        setReadiness(rRes.data);
        const rec = sRes.data.find((s) => s.recommended && s.remaining_slots > 0);
        const firstAvail = sRes.data.find((s) => s.remaining_slots > 0 && s.is_active);
        if (rec) setSelectedSlotId(rec.id);
        else if (firstAvail) setSelectedSlotId(firstAvail.id);
      })
      .catch(() => {
        setSlots([]);
      });
  }, [selectedCentreId, selectedDate]);

  const selectedCentre = centres.find((c) => c.id === selectedCentreId) || null;
  const selectedCrop = crops.find((c) => c.id === selectedCropId) || null;
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) || null;

  const handleSaveOfflineDraft = () => {
    if (!selectedCentre || !selectedCrop || !selectedSlot) {
      setError("Please select a centre, crop, and slot first.");
      return;
    }
    saveOfflineDraft({
      centre_id: selectedCentre.id,
      centre_name: selectedCentre.name,
      crop_id: selectedCrop.id,
      crop_name: selectedCrop.name,
      slot_id: selectedSlot.id,
      slot_label: selectedSlot.slot_label,
      slot_date: selectedDate,
      estimated_quantity_quintals: parseFloat(quantity) || 10,
      notes: notes || undefined,
    });
    setDrafts(loadOfflineDrafts());
    setSuccessMsg("Saved booking as an offline draft. Submit it once online!");
    setError(null);
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!isOnline) {
      handleSaveOfflineDraft();
      return;
    }

    if (!selectedCentreId || !selectedCropId || !selectedSlotId) {
      setError("Please select a procurement centre, crop, and available slot.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/farmer/bookings", {
        centre_id: selectedCentreId,
        crop_id: selectedCropId,
        slot_id: selectedSlotId,
        estimated_quantity_quintals: parseFloat(quantity),
        notes: notes.trim() || undefined,
      });
      setSuccessMsg(
        `Slot confirmed! Booking ${res.data.booking_code} • Token ${res.data.digital_token?.token_number}`
      );
      setTimeout(() => navigate("/farmer/bookings"), 1100);
    } catch (err) {
      setError(getErrorMessage(err, "Slot booking failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncDraft = async (draft: OfflineBookingDraft) => {
    setError(null);
    try {
      await api.post("/farmer/bookings", {
        centre_id: draft.centre_id,
        crop_id: draft.crop_id,
        slot_id: draft.slot_id,
        estimated_quantity_quintals: draft.estimated_quantity_quintals,
        notes: draft.notes,
      });
      removeOfflineDraft(draft.id);
      setDrafts(loadOfflineDrafts());
      setSuccessMsg("Offline draft synced and booked!");
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <PortalLayout title={t("bookSlot")}>
      <div className="space-y-6">
        {!isOnline && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3.5 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 font-medium">
            <CloudOff className="w-4 h-4 shrink-0" />
            <span>
              You are currently offline. Submitting will save a local Offline Booking Draft for
              sync when network resumes.
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Map & Centre Selection */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <MapPin className="w-4 h-4 text-forest-700 dark:text-forest-400" />
              <span>1. Select Procurement Centre (Mandi)</span>
            </h2>

            <CentreMap
              centres={centres}
              selectedCentreId={selectedCentreId}
              onSelectCentre={(c) => setSelectedCentreId(c.id)}
              heightClass="h-60"
            />

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {centres.map((c) => {
                const active = c.id === selectedCentreId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCentreId(c.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      active
                        ? "border-forest-600 bg-forest-50/70 dark:bg-forest-950/30 ring-1 ring-forest-600"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">
                          {lang === "hi" ? c.name_hi : c.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.district}, {c.state} • {c.open_time} - {c.close_time}
                        </p>
                      </div>
                      <StatusBadge status={c.operational_status} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot & Crop Form */}
          <div className="lg:col-span-7 space-y-5">
            {readiness && <ReadinessCard readiness={readiness} compact />}

            <form
              onSubmit={handleSubmitBooking}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-sm"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5">
                    <Sprout className="w-3.5 h-3.5 text-forest-600" />
                    <span>2. Select Crop</span>
                  </label>
                  <select
                    value={selectedCropId ?? ""}
                    onChange={(e) => setSelectedCropId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {crops.map((cr) => (
                      <option key={cr.id} value={cr.id}>
                        {lang === "hi" ? cr.name_hi : cr.name} — ₹{cr.msp_per_quintal}/Qtl
                      </option>
                    ))}
                  </select>
                  {selectedCrop && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      MSP: ₹{selectedCrop.msp_per_quintal}/Qtl • Moisture limit:{" "}
                      {selectedCrop.moisture_limit_pct}%
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-forest-600" />
                    <span>3. Select Date</span>
                  </label>
                  <select
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    {dateOptions.map((d, idx) => (
                      <option key={d} value={d}>
                        {d} {idx === 0 ? "(Today)" : idx === 1 ? "(Tomorrow)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slots Grid */}
              <div>
                <label className="block text-xs font-semibold mb-2">
                  4. Choose Available Time Window
                </label>
                {slots.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                    No slot schedules configured for this centre & date.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {slots.map((slot) => {
                      const full = slot.remaining_slots <= 0 || !slot.is_active;
                      const chosen = slot.id === selectedSlotId;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={full}
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`text-left p-3.5 rounded-xl border transition-all relative ${
                            full
                              ? "opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                              : chosen
                              ? "border-forest-600 bg-forest-50 dark:bg-forest-950/40 ring-1 ring-forest-600"
                              : "border-slate-200 dark:border-slate-800 hover:border-forest-400"
                          }`}
                        >
                          {slot.recommended && !full && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 mb-1.5">
                              <Sparkles className="w-3 h-3" /> Recommended
                            </span>
                          )}
                          <p className="text-xs font-bold">
                            {slot.start_time} - {slot.end_time}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{slot.slot_label}</p>
                          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold">
                            <span className="text-forest-700 dark:text-forest-400">
                              {slot.remaining_slots}/{slot.max_capacity} slots
                            </span>
                            <span className="text-slate-500">
                              {slot.remaining_quantity_quintals} Qtl left
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    5. Estimated Quantity (Quintals) *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="250"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                  {selectedCrop && (
                    <p className="text-[11px] text-forest-700 dark:text-forest-400 font-semibold mt-1">
                      Est. MSP Value: ₹
                      {(
                        (parseFloat(quantity) || 0) * selectedCrop.msp_per_quintal
                      ).toLocaleString("en-IN")}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Vehicle / Harvest Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Tractor MP04-AB-1190"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting || !selectedSlotId}
                  className="px-6 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 disabled:opacity-50 text-white font-semibold text-sm transition-colors"
                >
                  {submitting
                    ? "Confirming Atomic Slot..."
                    : isOnline
                    ? "Confirm Slot & Generate QR Token"
                    : "Save as Offline Draft"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveOfflineDraft}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Save Draft Locally
                </button>
              </div>
            </form>

            {drafts.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Saved Offline Drafts ({drafts.length})
                </h3>
                {drafts.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <span>
                      <b>{d.centre_name}</b> • {d.crop_name} ({d.estimated_quantity_quintals} Qtl) •{" "}
                      {d.slot_date}
                    </span>
                    <div className="flex gap-2">
                      <button
                        disabled={!isOnline}
                        onClick={() => handleSyncDraft(d)}
                        className="px-3 py-1 rounded-lg bg-forest-700 text-white font-semibold disabled:opacity-50"
                      >
                        Sync
                      </button>
                      <button
                        onClick={() => {
                          removeOfflineDraft(d.id);
                          setDrafts(loadOfflineDrafts());
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PortalLayout>
  );
};
