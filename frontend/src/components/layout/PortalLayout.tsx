import React, { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  Building2,
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  FileBarChart,
  Headphones,
  Home,
  IndianRupee,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Sprout,
  Sun,
  Truck,
  User as UserIcon,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { useAuth } from "../../context/AuthContext";
import { UserRole } from "../../types";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

function getNavItems(role: UserRole, t: (k: string, f?: string) => string): NavItem[] {
  if (role === "farmer") {
    return [
      { to: "/farmer", label: t("dashboard"), icon: <LayoutDashboard className="w-4 h-4" />, end: true },
      { to: "/farmer/book", label: t("bookSlot"), icon: <CalendarPlus className="w-4 h-4" /> },
      { to: "/farmer/bookings", label: t("myBookings"), icon: <CalendarCheck className="w-4 h-4" /> },
      { to: "/farmer/queue", label: t("liveQueue"), icon: <ListOrdered className="w-4 h-4" /> },
      { to: "/farmer/tracking", label: t("tracking"), icon: <Truck className="w-4 h-4" /> },
      { to: "/farmer/payments", label: t("payments"), icon: <IndianRupee className="w-4 h-4" /> },
      { to: "/farmer/notifications", label: t("notifications"), icon: <Bell className="w-4 h-4" /> },
      { to: "/farmer/profile", label: t("profile"), icon: <UserIcon className="w-4 h-4" /> },
    ];
  }
  if (role === "staff") {
    return [
      { to: "/staff", label: "Operations Queue", icon: <LayoutDashboard className="w-4 h-4" />, end: true },
      { to: "/staff/bookings", label: "Bookings & Weighbridge", icon: <ClipboardCheck className="w-4 h-4" /> },
      { to: "/staff/centre-status", label: "Centre Status Control", icon: <Building2 className="w-4 h-4" /> },
      { to: "/staff/reports", label: "Daily Reports", icon: <FileBarChart className="w-4 h-4" /> },
    ];
  }
  if (role === "officer") {
    return [
      { to: "/government", label: "State Overview", icon: <LayoutDashboard className="w-4 h-4" />, end: true },
      { to: "/government/centres", label: "Centre Monitor", icon: <Building2 className="w-4 h-4" /> },
      { to: "/government/farmers", label: "Farmers Registry", icon: <Users className="w-4 h-4" /> },
      { to: "/government/analytics", label: "Analytics & Reports", icon: <FileBarChart className="w-4 h-4" /> },
      { to: "/government/sync", label: "Gov Portal Sync", icon: <RefreshCw className="w-4 h-4" /> },
    ];
  }
  return [
    { to: "/admin", label: "System Health", icon: <ShieldCheck className="w-4 h-4" />, end: true },
    { to: "/admin/users", label: "Users & Staff", icon: <Users className="w-4 h-4" /> },
    { to: "/admin/centres", label: "Centres & Slots", icon: <Building2 className="w-4 h-4" /> },
    { to: "/admin/catalog", label: "Crops & Seasons", icon: <Sprout className="w-4 h-4" /> },
    { to: "/admin/settings", label: "Templates & Settings", icon: <Settings className="w-4 h-4" /> },
    { to: "/admin/audit-logs", label: "Audit Logs", icon: <ScrollText className="w-4 h-4" /> },
  ];
}

export const PortalLayout: React.FC<{
  title?: string;
  unreadCount?: number;
  children: React.ReactNode;
}> = ({ title, unreadCount, children }) => {
  const { user, logout } = useAuth();
  const { lang, setLang, theme, toggleTheme, isOnline, t } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  if (!user) return null;

  const navItems = getNavItems(user.role, t);

  const portalLabel =
    user.role === "farmer"
      ? t("farmerPortal")
      : user.role === "staff"
      ? t("staffPortal")
      : user.role === "officer"
      ? t("officerPortal")
      : t("adminPortal");

  const initials = user.full_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-[#f4f7f5] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Forest Green Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-gradient-to-b from-[#0b4f2d] via-[#0d5934] to-[#083820] text-white flex flex-col transition-transform duration-200 no-print shadow-xl ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="px-5 py-5 flex items-center justify-between border-b border-white/10">
          <NavLink to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/25 border border-emerald-300/30 text-emerald-300 flex items-center justify-center shadow-sm">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-lg leading-tight tracking-tight text-white">
                KisanSlot
              </div>
              <div className="text-[11px] text-emerald-200/85 font-medium leading-tight">
                Smart Farmer Procurement
              </div>
            </div>
          </NavLink>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-emerald-100 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#199455] text-white shadow-md shadow-black/20 font-semibold"
                    : "text-emerald-100/85 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3.5 space-y-3 border-t border-white/10">
          {/* Need Help Card */}
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
              <Headphones className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Need Help?</p>
              <p className="text-[11px] text-emerald-100/85 truncate">Call 1800-180-1551</p>
              <p className="text-[10px] text-emerald-200/75">Kisan Helpline Demo</p>
            </div>
          </div>

          {user.assigned_centre_name && (
            <div className="px-3 py-2 rounded-xl bg-black/20 text-[11px] text-emerald-100 truncate">
              Centre: {user.assigned_centre_name}
            </div>
          )}

          <div className="flex items-center justify-between px-1 text-[11px] text-emerald-200/80">
            <span>SIH Problem #26032</span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-rose-200 hover:text-white font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t("logout")}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Home className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
              <h1 className="text-base sm:text-lg font-bold truncate text-slate-800 dark:text-slate-100">
                {title || portalLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Online/Offline Pill */}
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isOnline
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{isOnline ? t("online") : t("offline")}</span>
            </span>

            {/* Segmented Language Toggle (हिंदी | English) */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang("hi")}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  lang === "hi"
                    ? "bg-white dark:bg-slate-900 text-forest-700 dark:text-forest-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  lang === "en"
                    ? "bg-white dark:bg-slate-900 text-forest-700 dark:text-forest-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                English
              </button>
            </div>

            {/* Notification Bell */}
            {user.role === "farmer" && (
              <Link
                to="/farmer/notifications"
                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title={t("notifications")}
              >
                <Bell className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                {typeof unreadCount === "number" && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle Dark Mode"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* User Avatar Pill */}
            <Link
              to={user.role === "farmer" ? "/farmer/profile" : "#"}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-forest-700 text-white text-xs font-extrabold flex items-center justify-center shadow-sm">
                {initials}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {user.full_name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                  {user.role}
                </div>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">{children}</main>

        <footer className="px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            © 2026 KisanSlot. Smart Farmer Procurement Platform | Built for Farmers, Designed for Trust.
          </span>
          <span className="font-semibold text-forest-700 dark:text-forest-400">
            Digital India • SIH 26032
          </span>
        </footer>
      </div>
    </div>
  );
};
