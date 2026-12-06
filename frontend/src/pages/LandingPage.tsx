import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Globe,
  HelpCircle,
  Mail,
  MapPin,
  Moon,
  Phone,
  QrCode,
  ShieldCheck,
  Sprout,
  Sun,
  Truck,
  Users,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { getRoleHomePath, useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { Crop, ProcurementCentre } from "../types";
import { CentreMap } from "../components/common/CentreMap";
import { StatusBadge } from "../components/common/StatusBadge";

interface PublicStats {
  is_demo_data: boolean;
  label: string;
  registered_farmers: number;
  active_centres: number;
  total_bookings: number;
  procured_quintals: number;
}

const FAQS = [
  {
    q: "How does KisanSlot prevent overcrowded mandis and double-booking?",
    a: "Every slot reservation executes inside an atomic database transaction that verifies both slot capacity and quintal quota before issuing a single-use signed QR Digital Token.",
  },
  {
    q: "What is Smart Centre Readiness (No Wasted Trip)?",
    a: "Before a farmer leaves their village, KisanSlot evaluates live centre operational status, weighbridge equipment status, staff availability, current queue load, and weather advisories to output GO, WAIT, or RESCHEDULE.",
  },
  {
    q: "Does KisanSlot collect Aadhaar numbers or connect to live PFMS banking?",
    a: "No. By design, KisanSlot avoids collecting sensitive Aadhaar numbers locally and uses an authorized-API adapter architecture. All payment statuses and PFMS references in this environment are clearly labelled as simulated demo records.",
  },
  {
    q: "Can farmers prepare a booking when rural mobile connectivity drops?",
    a: "Yes. When offline, the Book Slot form saves a local Offline Booking Draft in browser storage and lets the farmer sync it with one click as soon as connectivity returns.",
  },
];

export const LandingPage: React.FC = () => {
  const { lang, toggleLang, theme, toggleTheme, t } = useApp();
  const { isAuthenticated, user } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [centres, setCentres] = useState<ProcurementCentre[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    Promise.all([
      api.get<PublicStats>("/public/stats").catch(() => null),
      api.get<ProcurementCentre[]>("/centres").catch(() => null),
      api.get<Crop[]>("/crops").catch(() => null),
    ]).then(([sRes, cRes, crRes]) => {
      if (sRes) setStats(sRes.data);
      if (cRes) setCentres(cRes.data);
      if (crRes) setCrops(crRes.data);
    });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-forest-700 text-white flex items-center justify-center shadow-sm">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-base text-forest-800 dark:text-forest-400">
                {t("brand")}
              </span>
              <span className="hidden md:inline-block ml-2 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-forest-50 dark:bg-forest-900/40 text-forest-700 dark:text-forest-300 border border-forest-200 dark:border-forest-800">
                SIH 26032
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-forest-700 dark:hover:text-forest-400">
              {t("howItWorks")}
            </a>
            <a href="#centres" className="hover:text-forest-700 dark:hover:text-forest-400">
              Mandis & MSP
            </a>
            <a href="#transparency" className="hover:text-forest-700 dark:hover:text-forest-400">
              {t("transparency")}
            </a>
            <a href="#faq" className="hover:text-forest-700 dark:hover:text-forest-400">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === "en" ? "हिंदी" : "EN"}</span>
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
            {isAuthenticated && user ? (
              <Link
                to={getRoleHomePath(user.role)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-forest-700 text-white hover:bg-forest-800 shadow-sm"
              >
                <span>Open Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {t("login")}
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-forest-700 text-white hover:bg-forest-800 shadow-sm"
                >
                  <span>{t("register")}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-forest-900 via-forest-800 to-forest-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold text-forest-100">
              <span>{t("sihBadge")}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t("heroTitle")}
            </h1>
            <p className="text-base sm:text-lg text-forest-100/90 max-w-2xl leading-relaxed">
              {t("heroSubtitle")}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={isAuthenticated && user ? getRoleHomePath(user.role) : "/register"}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-saffron-500 hover:bg-saffron-600 text-white shadow-lg transition-colors"
              >
                <span>{t("getStarted")}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/20 border border-white/25 text-white transition-colors"
              >
                <span>{t("explorePortal")}</span>
              </Link>
            </div>
          </div>

          {/* Live Stats Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/10 backdrop-blur border border-white/20 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-forest-200">
                  {stats?.label || "Live Demo Environment Metrics"}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-400/30">
                  Demo DB Live
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
                  <p className="text-xs text-forest-200">Registered Farmers</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {stats ? stats.registered_farmers : "--"}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
                  <p className="text-xs text-forest-200">Active Mandis</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {stats ? stats.active_centres : centres.length || "--"}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
                  <p className="text-xs text-forest-200">Slot Bookings</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {stats ? stats.total_bookings : "--"}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5 border border-white/10">
                  <p className="text-xs text-forest-200">Procured (Qtl)</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {stats ? stats.procured_quintals : "--"}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-forest-200/80">
                Sign in on the Demo Portal to test Farmer, Centre Staff, Government Officer, and
                Super Admin workflows end-to-end.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold">{t("howItWorks")}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            End-to-end digital procurement workflow eliminating physical queues and wasted tractor trips.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: "01",
              title: "Smart Readiness & Slot Book",
              desc: "Check GO/WAIT/RESCHEDULE status, weather, and book an atomic mandi slot.",
              icon: <CalendarCheck className="w-5 h-5 text-forest-700 dark:text-forest-400" />,
            },
            {
              step: "02",
              title: "Signed QR Digital Token",
              desc: "Receive an HMAC-signed QR token with live queue position and wait estimate.",
              icon: <QrCode className="w-5 h-5 text-forest-700 dark:text-forest-400" />,
            },
            {
              step: "03",
              title: "Weighbridge & Quality Check",
              desc: "Centre staff scan QR on arrival, log gross/tare weight, moisture, and FAQ grade.",
              icon: <Truck className="w-5 h-5 text-forest-700 dark:text-forest-400" />,
            },
            {
              step: "04",
              title: "MSP Settlement & Oversight",
              desc: "Transparent MSP calculation, payment tracking, and district officer analytics.",
              icon: <ShieldCheck className="w-5 h-5 text-forest-700 dark:text-forest-400" />,
            },
          ].map((card) => (
            <div
              key={card.step}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-forest-50 dark:bg-forest-900/40 flex items-center justify-center">
                  {card.icon}
                </div>
                <span className="text-xs font-extrabold text-slate-400">STEP {card.step}</span>
              </div>
              <h3 className="font-bold text-base">{card.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                {card.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Mandis Map & MSP Rates */}
      <section id="centres" className="bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-forest-700 dark:text-forest-400" />
                  <span>Active Procurement Mandis</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Real-time operational status across Madhya Pradesh demo centres
                </p>
              </div>
            </div>

            <CentreMap centres={centres} heightClass="h-80" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {centres.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{c.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {c.district}, {c.state} • {c.code}
                      </p>
                    </div>
                    <StatusBadge status={c.operational_status} />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                    Capacity: {c.daily_capacity_slots} slots • {c.daily_capacity_quintals} Qtl/day
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
                <Sprout className="w-5 h-5 text-forest-700 dark:text-forest-400" />
                <span>Reference MSP Crop Catalog</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Minimum Support Price (INR / Quintal) & FAQ Moisture Limits
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
              {crops.map((crop) => (
                <div key={crop.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm">
                      {crop.name}{" "}
                      <span className="text-xs font-normal text-slate-500">({crop.name_hi})</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Max Moisture: {crop.moisture_limit_pct}% • {crop.category}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-forest-700 dark:text-forest-400 text-sm">
                      ₹{crop.msp_per_quintal.toLocaleString("en-IN")}
                    </p>
                    <p className="text-[10px] text-slate-400">per {crop.unit}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transparency & Governance */}
      <section id="transparency" className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="rounded-2xl bg-forest-50 dark:bg-forest-950/30 border border-forest-200 dark:border-forest-800/70 p-6 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-extrabold text-forest-900 dark:text-forest-200">
            {t("transparency")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
            <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-forest-100 dark:border-slate-800">
              <CheckCircle2 className="w-5 h-5 text-forest-600 mb-2" />
              <h3 className="font-bold text-sm">Privacy-First Identity</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                No Aadhaar numbers are collected or stored. Farmers carry a platform-generated
                Farmer Code awaiting authorized state registry API verification.
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-forest-100 dark:border-slate-800">
              <Building2 className="w-5 h-5 text-forest-600 mb-2" />
              <h3 className="font-bold text-sm">Authorized Adapter Pattern</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Integrations with MP e-Uparjan, CFPP, and State Portals run via clean mock adapters
                using labelled sample datasets without scraping live sites.
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-forest-100 dark:border-slate-800">
              <Users className="w-5 h-5 text-forest-600 mb-2" />
              <h3 className="font-bold text-sm">Role-Enforced Security</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Strict JWT authentication, token revocation on logout, RBAC enforcement across 4
                roles, and comprehensive audit logging.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="text-2xl font-extrabold text-center mb-6 flex items-center justify-center gap-2">
          <HelpCircle className="w-6 h-6 text-forest-700 dark:text-forest-400" />
          <span>{t("faq")}</span>
        </h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-semibold text-sm"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-300 py-10 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 font-bold text-white">
              <Sprout className="w-5 h-5 text-forest-400" />
              <span>KisanSlot — SIH Problem Statement 26032</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Smart Agricultural Procurement & Farmer Slot Management Platform
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> Kisan Helpline Demo: 1800-180-1551
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> support@kisanslot.demo
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
