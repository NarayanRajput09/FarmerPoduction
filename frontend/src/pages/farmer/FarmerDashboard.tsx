import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  QrCode,
  Radio,
  RefreshCw,
  Sprout,
  TrendingUp,
  Truck,
  UploadCloud,
  Users,
} from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { QRTokenModal } from "../../components/common/QRTokenModal";
import { useApp } from "../../context/AppContext";
import { api, getErrorMessage } from "../../services/api";
import {
  loadOfflineDrafts,
  OfflineBookingDraft,
  removeOfflineDraft,
} from "../../services/offlineQueue";
import { getSocket } from "../../services/socket";
import {
  Booking,
  CentreReadiness,
  DigitalToken,
  NotificationItem,
  ProcurementCentre,
  ProcurementTimeline,
} from "../../types";

interface DashboardResponse {
  farmer: Record<string, unknown>;
  total_bookings: number;
  upcoming_booking: Booking | null;
  active_token: DigitalToken | null;
  queue_position: number | null;
  current_serving_token: string | null;
  estimated_wait_minutes: number | null;
  readiness_status: CentreReadiness | null;
  total_procured_quintals: number;
  total_paid_amount: number;
  pending_payment_amount: number;
  unread_notifications: number;
  recent_notifications: NotificationItem[];
}

const Sparkline: React.FC<{ color: string; points: string }> = ({ color, points }) => (
  <svg viewBox="0 0 80 28" className="w-16 h-7 shrink-0" fill="none">
    <polyline
      fill="none"
      stroke={color}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      points={points}
    />
  </svg>
);

const PROGRESS_STEPS = [
  { key: "BOOKED", label: "Booked" },
  { key: "ARRIVED", label: "Arrived" },
  { key: "WEIGHED", label: "Weighed" },
  { key: "QUALITY_CHECKED", label: "Quality Checked" },
  { key: "PAYMENT_PROCESSING", label: "Payment Processing" },
];

export const FarmerDashboard: React.FC = () => {
  const { lang, isOnline, t } = useApp();
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [latestProcurement, setLatestProcurement] = useState<ProcurementTimeline | null>(null);
  const [activeCentresCount, setActiveCentresCount] = useState<number>(4);
  const [fallbackReadiness, setFallbackReadiness] = useState<CentreReadiness | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrBooking, setQrBooking] = useState<Booking | null>(null);
  const [drafts, setDrafts] = useState<OfflineBookingDraft[]>(() => loadOfflineDrafts());
  const [syncingDraftId, setSyncingDraftId] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const [dashRes, bookingsRes, procRes, centresRes] = await Promise.all([
        api.get<DashboardResponse>("/farmer/dashboard"),
        api.get<Booking[]>("/farmer/bookings").catch(() => ({ data: [] as Booking[] })),
        api
          .get<ProcurementTimeline[]>("/farmer/procurement-history")
          .catch(() => ({ data: [] as ProcurementTimeline[] })),
        api
          .get<ProcurementCentre[]>("/centres")
          .catch(() => ({ data: [] as ProcurementCentre[] })),
      ]);

      setData(dashRes.data);
      setRecentBookings(bookingsRes.data.slice(0, 4));
      setLatestProcurement(procRes.data[0] || null);
      if (centresRes.data.length > 0) {
        setActiveCentresCount(centresRes.data.length);
        if (!dashRes.data.readiness_status) {
          const rRes = await api
            .get<CentreReadiness>(`/centres/${centresRes.data[0].id}/readiness`)
            .catch(() => null);
          if (rRes) setFallbackReadiness(rRes.data);
        }
      }
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load farmer dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const socket = getSocket();
    const centreId = data?.upcoming_booking?.centre_id;
    if (centreId) {
      socket.emit("join_centre", { centre_id: centreId });
    }
    const onRefresh = () => fetchDashboard();
    socket.on("queue_updated", onRefresh);
    socket.on("centre_status_updated", onRefresh);
    socket.on("notification", onRefresh);
    return () => {
      socket.off("queue_updated", onRefresh);
      socket.off("centre_status_updated", onRefresh);
      socket.off("notification", onRefresh);
    };
  }, [data?.upcoming_booking?.centre_id, fetchDashboard]);

  const handleSyncDraft = async (draft: OfflineBookingDraft) => {
    setSyncingDraftId(draft.id);
    try {
      await api.post("/farmer/bookings", {
        centre_id: draft.centre_id,
        crop_id: draft.crop_id,
        slot_id: draft.slot_id,
        estimated_quantity_quintals: draft.estimated_quantity_quintals,
        notes: draft.notes || "Synced from offline draft",
      });
      removeOfflineDraft(draft.id);
      setDrafts(loadOfflineDrafts());
      await fetchDashboard();
    } catch (err) {
      alert(getErrorMessage(err, "Could not sync draft booking."));
    } finally {
      setSyncingDraftId(null);
    }
  };

  const readiness = data?.readiness_status || fallbackReadiness;

  // Map procurement stage to the 5-step progress strip
  const getStepIndex = (stage?: string): number => {
    if (!stage) return 0;
    if (stage === "PAID" || stage === "PROCUREMENT_COMPLETED") return 4;
    const idx = PROGRESS_STEPS.findIndex((s) => s.key === stage);
    return idx >= 0 ? idx : 0;
  };
  const activeStepIdx = getStepIndex(latestProcurement?.current_stage);

  return (
    <PortalLayout title={t("dashboard")} unreadCount={data?.unread_notifications}>
      <div className="space-y-5">
        {/* Hero Banner (Matching Reference) */}
        <div className="relative rounded-2xl overflow-hidden border border-emerald-200/80 dark:border-slate-800 shadow-sm min-h-[210px] flex items-center">
          <img
            src="/images/hero-farmer.jpg"
            alt="KisanSlot Farmer Harvest"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-white/85 to-black/25 dark:from-slate-950/75 dark:via-slate-900/90 dark:to-slate-950/75" />

          <div className="relative z-10 w-full px-5 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="hidden lg:block lg:col-span-2" />

            <div className="lg:col-span-6 text-center lg:text-left bg-white/75 dark:bg-slate-900/80 backdrop-blur-sm rounded-2xl p-4 sm:p-5 border border-white/60 dark:border-slate-700/60 shadow-sm">
              <div className="inline-flex items-center gap-1.5 text-forest-700 dark:text-forest-400 font-extrabold text-sm mb-1">
                <Sprout className="w-4 h-4" />
                <span>KisanSlot</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Your harvest deserves a{" "}
                <span className="text-forest-700 dark:text-emerald-400 italic">better journey.</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                Check centre readiness, book your slot and track procurement — all in one place.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <Link
                  to="/farmer/book"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
                >
                  <span>Book a Procurement Slot</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Right Smart Readiness Glass Box */}
            <div className="lg:col-span-4 rounded-2xl bg-[#0b3d24]/88 backdrop-blur-md text-white p-4 border border-white/15 shadow-lg space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-emerald-500/30 text-emerald-300 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs font-extrabold leading-tight">Smart Procurement</p>
                  <p className="text-[11px] text-emerald-200/85">No-Wasted-Trip Readiness</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs pt-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-bold text-[10px] w-20 text-center">
                    GO
                  </span>
                  <span className="text-emerald-50">Centre Ready</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white font-bold text-[10px] w-20 text-center">
                    WAIT
                  </span>
                  <span className="text-amber-50">High Queue</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold text-[10px] w-20 text-center">
                    RESCHEDULE
                  </span>
                  <span className="text-rose-50">Unavailable</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Offline Drafts Sync Banner */}
        {drafts.length > 0 && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-200">
              <span className="flex items-center gap-2">
                <UploadCloud className="w-4 h-4" />
                {drafts.length} Offline Booking Draft(s) Pending Sync
              </span>
              <span>{isOnline ? "Online — Ready" : "Offline"}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {drafts.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-amber-200/70 dark:border-amber-800/60 text-xs"
                >
                  <div className="truncate">
                    <p className="font-bold truncate">
                      {d.centre_name} • {d.crop_name} ({d.estimated_quantity_quintals} Qtl)
                    </p>
                    <p className="text-slate-500">{d.slot_date}</p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      disabled={!isOnline || syncingDraftId === d.id}
                      onClick={() => handleSyncDraft(d)}
                      className="px-2.5 py-1 rounded-lg bg-forest-700 text-white font-semibold disabled:opacity-50"
                    >
                      {syncingDraftId === d.id ? "..." : "Submit"}
                    </button>
                    <button
                      onClick={() => {
                        removeOfflineDraft(d.id);
                        setDrafts(loadOfflineDrafts());
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Row 2: 4 KPI Cards with Colored Circles & Sparklines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t("totalBookings")}
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-extrabold">
                    {loading && !data ? "--" : data?.total_bookings ?? 0}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-0.5">
                    <TrendingUp className="w-3 h-3" /> Active
                  </span>
                </div>
              </div>
            </div>
            <Sparkline color="#16a34a" points="2,24 18,18 32,20 48,10 64,13 78,4" />
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Sprout className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Procurement Quantity
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-extrabold">
                    {loading && !data ? "--" : `${data?.total_procured_quintals ?? 0} Qtls`}
                  </span>
                </div>
              </div>
            </div>
            <Sparkline color="#f59e0b" points="2,22 18,20 34,15 50,17 64,9 78,6" />
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Paid / Pending (Demo)
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-extrabold">
                    ₹{(data?.total_paid_amount ?? 0).toLocaleString("en-IN")}
                  </span>
                  {(data?.pending_payment_amount ?? 0) > 0 && (
                    <span className="text-[11px] font-semibold text-amber-600">
                      +₹{data?.pending_payment_amount.toLocaleString("en-IN")}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <Sparkline color="#2563eb" points="2,18 20,21 36,14 52,16 66,8 78,10" />
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Active Centres
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-xl font-extrabold">{activeCentresCount}</span>
                  <span className="text-[11px] font-semibold text-emerald-600">Mandis Live</span>
                </div>
              </div>
            </div>
            <Sparkline color="#7c3aed" points="2,24 18,21 36,18 52,14 66,11 78,5" />
          </div>
        </div>

        {/* Row 3: Centre Readiness | Quick Actions | Live Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Centre Readiness Card */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <MapPin className="w-4 h-4 text-forest-700 dark:text-forest-400" />
                <span>Centre Readiness</span>
              </div>
              <button
                onClick={fetchDashboard}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-forest-700"
              >
                <span>Refresh</span>
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            {readiness ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
                  <img
                    src="/images/mandi-centre.jpg"
                    alt={readiness.centre_name}
                    className="sm:col-span-5 w-full h-28 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
                  />
                  <div className="sm:col-span-7 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-sm leading-snug">{readiness.centre_name}</h3>
                      <StatusBadge status={readiness.operational_status} />
                    </div>
                    <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <p className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Queue Length: <b>{readiness.queue_waiting_count} farmers</b>
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Estimated Wait: <b>{readiness.estimated_wait_minutes} min</b>
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <CalendarCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Available Slots: <b>{readiness.available_slots_today}</b>
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                    readiness.recommendation === "GO"
                      ? "bg-emerald-50/80 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800"
                      : readiness.recommendation === "WAIT"
                      ? "bg-amber-50/80 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800"
                      : "bg-rose-50/80 border-rose-200 dark:bg-rose-950/30 dark:border-rose-800"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Recommendation: {readiness.recommendation}</span>
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                      {readiness.reasons[0] || "Centre status verified."}
                    </p>
                  </div>
                  <Link
                    to="/farmer/book"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-forest-700 hover:bg-forest-800 text-white text-xs font-bold shrink-0"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500">
                Loading centre readiness...
              </div>
            )}
          </div>

          {/* Quick Actions 2x2 Pastel Grid */}
          <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col">
            <div className="flex items-center gap-2 font-bold text-sm mb-3.5">
              <CalendarPlus className="w-4 h-4 text-forest-700 dark:text-forest-400" />
              <span>Quick Actions</span>
            </div>
            <div className="grid grid-cols-2 gap-3 flex-1">
              <Link
                to="/farmer/book"
                className="rounded-xl bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/60 p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <CalendarPlus className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  Book a Procurement Slot
                </span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  if (data?.upcoming_booking?.digital_token) {
                    setQrBooking(data.upcoming_booking);
                  } else {
                    navigate("/farmer/bookings");
                  }
                }}
                className="rounded-xl bg-blue-50 hover:bg-blue-100/80 dark:bg-blue-950/30 dark:hover:bg-blue-950/50 border border-blue-100 dark:border-blue-900/60 p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <QrCode className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  Get My Digital Token
                </span>
              </button>

              <Link
                to="/farmer/tracking"
                className="rounded-xl bg-purple-50 hover:bg-purple-100/80 dark:bg-purple-950/30 dark:hover:bg-purple-950/50 border border-purple-100 dark:border-purple-900/60 p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <Truck className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  Track My Procurement
                </span>
              </Link>

              <Link
                to="/farmer/notifications"
                className="rounded-xl bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/50 border border-amber-100 dark:border-amber-900/60 p-3 flex flex-col items-center justify-center text-center gap-2 transition-colors"
              >
                <Bell className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  View Notifications
                </span>
              </Link>
            </div>
          </div>

          {/* Live Queue Dark Emerald Card */}
          <div className="lg:col-span-4 relative rounded-2xl overflow-hidden text-white shadow-sm border border-forest-900 flex flex-col justify-between p-5 min-h-[250px]">
            <img
              src="/images/live-queue-bg.jpg"
              alt="Live Queue Background"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0a3c22]/95 via-[#0d4d2c]/85 to-[#0b3f23]/65" />

            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Radio className="w-4 h-4 text-emerald-300" />
                <span>Live Queue</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-[11px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                Live
              </span>
            </div>

            <div className="relative z-10 my-3">
              <p className="text-xs text-emerald-100/85 font-medium">Current Serving Token</p>
              <p className="text-4xl font-extrabold tracking-tight text-amber-300 mt-1">
                {data?.current_serving_token || data?.active_token?.token_number || "--"}
              </p>
              <div className="mt-3 space-y-1 text-xs text-emerald-50/90">
                <p>
                  Your Token:{" "}
                  <b className="text-white">{data?.active_token?.token_number || "None"}</b> •
                  Position:{" "}
                  <b className="text-white">
                    {data?.queue_position ? `#${data.queue_position} in Queue` : "--"}
                  </b>
                </p>
                <p>
                  Estimated Wait:{" "}
                  <b className="text-white">
                    {data?.estimated_wait_minutes !== null &&
                    data?.estimated_wait_minutes !== undefined
                      ? `${data.estimated_wait_minutes} min`
                      : "--"}
                  </b>
                </p>
              </div>
            </div>

            <Link
              to="/farmer/queue"
              className="relative z-10 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-xs sm:text-sm shadow transition-colors"
            >
              <span>View Live Updates</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Row 4: My Recent Bookings | Procurement Progress | Notifications */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* My Recent Bookings */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-forest-700 dark:text-forest-400" />
                <span>My Recent Bookings</span>
              </h3>
              <Link
                to="/farmer/bookings"
                className="text-xs font-semibold text-forest-700 dark:text-forest-400 hover:underline"
              >
                View All →
              </Link>
            </div>

            {recentBookings.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No bookings yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="pb-2 font-semibold">Crop</th>
                      <th className="pb-2 font-semibold">Centre</th>
                      <th className="pb-2 font-semibold">Date</th>
                      <th className="pb-2 font-semibold">Slot</th>
                      <th className="pb-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {recentBookings.map((b) => (
                      <tr key={b.id}>
                        <td className="py-2.5 font-semibold">
                          {lang === "hi" ? b.crop_name_hi : b.crop_name}
                        </td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-400 truncate max-w-[120px]">
                          {b.centre_district}
                        </td>
                        <td className="py-2.5 text-slate-500 whitespace-nowrap">
                          {b.booking_date}
                        </td>
                        <td className="py-2.5 text-slate-500 whitespace-nowrap">
                          {b.start_time}-{b.end_time}
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusBadge status={b.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Procurement Progress */}
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Truck className="w-4 h-4 text-forest-700 dark:text-forest-400" />
                <span>Procurement Progress</span>
              </h3>
              <Link
                to="/farmer/tracking"
                className="text-xs font-semibold text-forest-700 dark:text-forest-400 hover:underline"
              >
                View Details →
              </Link>
            </div>

            {latestProcurement ? (
              <div className="space-y-4 my-auto">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{latestProcurement.crop_name}</span>
                  <span className="font-mono text-slate-500">{latestProcurement.booking_code}</span>
                </div>

                {/* Horizontal Stepper */}
                <div className="relative pt-1 pb-2">
                  <div className="flex items-center justify-between relative">
                    <div className="absolute left-4 right-4 top-3.5 h-0.5 bg-slate-200 dark:bg-slate-700" />
                    <div
                      className="absolute left-4 top-3.5 h-0.5 bg-emerald-600 transition-all"
                      style={{ width: `${(activeStepIdx / (PROGRESS_STEPS.length - 1)) * 88}%` }}
                    />
                    {PROGRESS_STEPS.map((st, idx) => {
                      const done = idx < activeStepIdx;
                      const current = idx === activeStepIdx;
                      return (
                        <div
                          key={st.key}
                          className="relative z-10 flex flex-col items-center text-center w-14"
                        >
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                              done
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : current
                                ? "bg-white dark:bg-slate-900 border-emerald-600 text-emerald-600"
                                : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-400"
                            }`}
                          >
                            {done ? "✓" : current ? "●" : idx + 1}
                          </div>
                          <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 mt-1.5 leading-tight">
                            {st.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>{latestProcurement.centre_name}</span>
                  <StatusBadge status={latestProcurement.current_stage} />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-8 text-center">
                No active procurement lots yet.
              </p>
            )}
          </div>

          {/* Notifications Feed */}
          <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Bell className="w-4 h-4 text-forest-700 dark:text-forest-400" />
                <span>{t("notifications")}</span>
              </h3>
              <Link
                to="/farmer/notifications"
                className="text-xs font-semibold text-forest-700 dark:text-forest-400 hover:underline"
              >
                View All →
              </Link>
            </div>

            {!data || data.recent_notifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No notifications yet.</p>
            ) : (
              <div className="space-y-3">
                {data.recent_notifications.slice(0, 3).map((n) => (
                  <div key={n.id} className="flex items-start gap-2.5 text-xs">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        n.category === "PAYMENT"
                          ? "bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300"
                          : n.category === "QUEUE"
                          ? "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                      }`}
                    >
                      {n.category === "PAYMENT" ? (
                        <IndianRupee className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {lang === "hi" ? n.title_hi : n.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {lang === "hi" ? n.message_hi : n.message}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <QRTokenModal booking={qrBooking} onClose={() => setQrBooking(null)} />
    </PortalLayout>
  );
};
