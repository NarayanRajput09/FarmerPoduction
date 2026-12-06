import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, QrCode, XCircle } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { QRTokenModal } from "../../components/common/QRTokenModal";
import { StatusBadge } from "../../components/common/StatusBadge";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import { Booking, SlotAvailability } from "../../types";

export const MyBookingsPage: React.FC = () => {
  const { lang, t } = useApp();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrBooking, setQrBooking] = useState<Booking | null>(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>("");
  const [availableSlots, setAvailableSlots] = useState<SlotAvailability[]>([]);
  const [newSlotId, setNewSlotId] = useState<number | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const q = filterStatus ? `?status=${filterStatus}` : "";
      const res = await api.get<Booking[]>(`/farmer/bookings${q}`);
      setBookings(res.data);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openReschedule = async (booking: Booking) => {
    setRescheduleTarget(booking);
    setRescheduleDate(booking.booking_date);
    setNewSlotId(null);
    try {
      const res = await api.get<SlotAvailability[]>(
        `/centres/${booking.centre_id}/availability?slot_date=${booking.booking_date}`
      );
      setAvailableSlots(res.data);
    } catch {
      setAvailableSlots([]);
    }
  };

  const handleDateChangeForReschedule = async (nextDate: string) => {
    if (!rescheduleTarget) return;
    setRescheduleDate(nextDate);
    setNewSlotId(null);
    try {
      const res = await api.get<SlotAvailability[]>(
        `/centres/${rescheduleTarget.centre_id}/availability?slot_date=${nextDate}`
      );
      setAvailableSlots(res.data);
    } catch {
      setAvailableSlots([]);
    }
  };

  const confirmReschedule = async () => {
    if (!rescheduleTarget || !newSlotId) return;
    setActionBusy(true);
    try {
      await api.patch(`/farmer/bookings/${rescheduleTarget.id}`, {
        action: "reschedule",
        new_slot_id: newSlotId,
        reason: "Farmer requested reschedule",
      });
      setRescheduleTarget(null);
      await loadBookings();
    } catch (err) {
      alert(getErrorMessage(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async (booking: Booking) => {
    const reason = window.prompt("Reason for cancellation (optional):") ?? "Farmer cancelled";
    try {
      await api.patch(`/farmer/bookings/${booking.id}`, {
        action: "cancel",
        reason,
      });
      await loadBookings();
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  return (
    <PortalLayout title={t("myBookings")}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["", "BOOKED", "ARRIVED", "WEIGHED", "PROCUREMENT_COMPLETED", "PAID", "CANCELLED"].map(
              (st) => (
                <button
                  key={st || "ALL"}
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    filterStatus === st
                      ? "bg-forest-700 text-white border-forest-700"
                      : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {st ? st.replace(/_/g, " ") : "All Bookings"}
                </button>
              )
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-4 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
            No bookings found for this filter.
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {b.booking_code}
                    </span>
                    <StatusBadge status={b.status} />
                    {b.readiness_recommendation && (
                      <StatusBadge status={b.readiness_recommendation} />
                    )}
                    {b.digital_token && (
                      <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-forest-50 dark:bg-forest-900/40 text-forest-700 dark:text-forest-300 border border-forest-200 dark:border-forest-800">
                        Token: {b.digital_token.token_number}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base">{b.centre_name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {lang === "hi" ? b.crop_name_hi : b.crop_name} •{" "}
                    <b>{b.estimated_quantity_quintals} Qtl</b> • Date: <b>{b.booking_date}</b> (
                    {b.start_time} - {b.end_time})
                  </p>
                  {b.queue_position && (
                    <p className="text-xs text-forest-700 dark:text-forest-400 font-medium">
                      Live Queue Position: #{b.queue_position} • Est. Wait:{" "}
                      {b.estimated_wait_minutes} min (Serving: {b.current_serving_token || "--"})
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {b.digital_token && (
                    <button
                      onClick={() => setQrBooking(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-semibold"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>QR Token</span>
                    </button>
                  )}
                  {b.status === "BOOKED" && (
                    <>
                      <button
                        onClick={() => openReschedule(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <CalendarClock className="w-4 h-4" />
                        <span>Reschedule</span>
                      </button>
                      <button
                        onClick={() => handleCancel(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Cancel</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <QRTokenModal booking={qrBooking} onClose={() => setQrBooking(null)} />

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xl">
            <h3 className="font-bold text-base">
              Reschedule {rescheduleTarget.booking_code}
            </h3>
            <div>
              <label className="block text-xs font-semibold mb-1">New Date</label>
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => handleDateChangeForReschedule(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {availableSlots.map((s) => {
                const disabled = s.remaining_slots <= 0 || s.id === rescheduleTarget.slot_id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setNewSlotId(s.id)}
                    className={`w-full text-left p-3 rounded-xl border text-xs ${
                      disabled
                        ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800"
                        : newSlotId === s.id
                        ? "border-forest-600 bg-forest-50 dark:bg-forest-950/40"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="font-bold">
                      {s.start_time} - {s.end_time} ({s.slot_label})
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {s.remaining_slots} slots • {s.remaining_quantity_quintals} Qtl available
                    </div>
                  </button>
                );
              })}
              {availableSlots.length === 0 && (
                <p className="text-xs text-slate-500">No slots found for selected date.</p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                Close
              </button>
              <button
                disabled={!newSlotId || actionBusy}
                onClick={confirmReschedule}
                className="px-4 py-2 rounded-xl bg-forest-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {actionBusy ? "Updating..." : "Confirm Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
};
