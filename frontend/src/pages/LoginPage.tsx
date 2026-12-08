import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Mail,
  Moon,
  Phone,
  ShieldCheck,
  Sprout,
  Sun,
  WifiOff,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { getRoleHomePath, useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";
import { UserRole } from "../types";

const SAVED_IDENTIFIER_KEY = "kisanslot_saved_identifier";

interface DemoAccount {
  id: UserRole;
  role: string;
  roleHi: string;
  name: string;
  location: string;
  identifier: string;
  pass: string;
  badge: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "farmer",
    role: "Farmer",
    roleHi: "किसान",
    name: "Ramesh Patel",
    location: "Bhopal",
    identifier: "9876543210",
    pass: "Farmer@123",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  {
    id: "staff",
    role: "Centre Staff",
    roleHi: "केंद्र स्टाफ",
    name: "Anil Sharma",
    location: "Karond Mandi",
    identifier: "9876543220",
    pass: "Staff@123",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  },
  {
    id: "officer",
    role: "Gov Officer",
    roleHi: "सरकारी अधिकारी",
    name: "Dr. Rajesh Deshmukh",
    location: "District HQ",
    identifier: "9876543230",
    pass: "Officer@123",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  },
  {
    id: "admin",
    role: "Super Admin",
    roleHi: "सुपर एडमिन",
    name: "Vikram Singh",
    location: "State Control",
    identifier: "9876543240",
    pass: "Admin@123",
    badge: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  },
];

export const LoginPage: React.FC = () => {
  const { lang, toggleLang, theme, toggleTheme, isOnline, t } = useApp();
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [identifier, setIdentifier] = useState<string>(() => {
    return localStorage.getItem(SAVED_IDENTIFIER_KEY) || "";
  });
  const [password, setPassword] = useState("");
  const [rememberId, setRememberId] = useState<boolean>(() => {
    return Boolean(localStorage.getItem(SAVED_IDENTIFIER_KEY));
  });
  const [selectedRole, setSelectedRole] = useState<UserRole | "all">("all");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(null);

  const isHi = lang === "hi";
  const isEmailInput = identifier.includes("@");

  useEffect(() => {
    if (!rememberId) {
      localStorage.removeItem(SAVED_IDENTIFIER_KEY);
    }
  }, [rememberId]);

  const performLogin = async (id: string, pwd: string, demoKey?: string) => {
    const cleanId = id.trim();
    if (!cleanId || !pwd) {
      setError(
        isHi
          ? "कृपया मोबाइल नंबर या ईमेल और पासवर्ड दर्ज करें।"
          : "Please enter your mobile number or email and password."
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    setActiveDemoId(demoKey ?? null);

    try {
      if (rememberId) {
        localStorage.setItem(SAVED_IDENTIFIER_KEY, cleanId);
      } else {
        localStorage.removeItem(SAVED_IDENTIFIER_KEY);
      }
      const loggedInUser = await login(cleanId, pwd);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || getRoleHomePath(loggedInUser.role), { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          isHi
            ? "लॉगिन विफल रहा। कृपया अपनी जानकारी जांचें।"
            : "Sign in failed. Please check your credentials."
        )
      );
    } finally {
      setSubmitting(false);
      setActiveDemoId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-forest-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-950 dark:to-forest-950/30 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-forest-700 dark:hover:text-forest-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHi ? "होम पर वापस जाएं" : "Back to Home"}</span>
        </Link>

        <div className="flex items-center gap-2">
          {!isOnline && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <WifiOff className="w-3.5 h-3.5" />
              <span>{t("offline")}</span>
            </span>
          )}
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle language"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isHi ? "EN" : "हिंदी"}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center py-8 px-4 sm:px-6">
        <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Login Form */}
          <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-forest-700 text-white flex items-center justify-center shadow-sm">
                    <Sprout className="w-6 h-6" />
                  </div>
                  <div>
                    <h1 className="text-xl font-extrabold tracking-tight">
                      {isHi ? "किसानस्लॉट में साइन इन करें" : "Sign In to KisanSlot"}
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isHi
                        ? "किसान, मंडी स्टाफ, अधिकारी या एडमिन पोर्टल एक्सेस करें"
                        : "Access Farmer, Mandi Staff, Officer, or Admin Portal"}
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-forest-50 dark:bg-forest-900/40 text-forest-700 dark:text-forest-300 border border-forest-200 dark:border-forest-800">
                  SIH 26032
                </span>
              </div>

              {isAuthenticated && user && (
                <div className="mb-5 rounded-xl bg-forest-50 dark:bg-forest-950/40 border border-forest-200 dark:border-forest-800 px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-forest-900 dark:text-forest-200">
                    <CheckCircle2 className="w-4 h-4 text-forest-700 dark:text-forest-400 shrink-0" />
                    <span>
                      {isHi ? "वर्तमान सत्र:" : "Signed in as"}{" "}
                      <strong>{user.full_name}</strong> ({user.role})
                    </span>
                  </div>
                  <Link
                    to={getRoleHomePath(user.role)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-forest-700 dark:text-forest-400 hover:underline shrink-0"
                  >
                    <span>{isHi ? "पोर्टल खोलें" : "Open Portal"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {/* Role Focus Pills */}
              <div className="mb-5">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                  {isHi ? "पोर्टल भूमिका चुनें" : "Select Portal Role"}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("all")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      selectedRole === "all"
                        ? "bg-forest-700 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {isHi ? "सभी" : "All"}
                  </button>
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setSelectedRole(acc.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        selectedRole === acc.id
                          ? "bg-forest-700 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      {isHi ? acc.roleHi : acc.role}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    {isHi ? "मोबाइल नंबर या ईमेल" : "Mobile Number or Email"}
                  </label>
                  <div className="relative">
                    {isEmailInput ? (
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    ) : (
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    )}
                    <input
                      id="login-identifier"
                      type="text"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. 9876543210 or user@kisanslot.demo"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {isHi ? "पासवर्ड" : "Password"}
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-forest-700 dark:text-forest-400 hover:underline"
                    >
                      {isHi ? "पासवर्ड भूल गए?" : "Forgot password?"}
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPass ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isHi ? "पासवर्ड दर्ज करें" : "Enter password"}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((prev) => !prev)}
                      aria-label={showPass ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberId}
                      onChange={(e) => setRememberId(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 text-forest-700 focus:ring-forest-600"
                    />
                    <span>{isHi ? "मोबाइल/ईमेल याद रखें" : "Remember mobile/email"}</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  {submitting && !activeDemoId ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isHi ? "साइन इन हो रहा है..." : "Signing in..."}</span>
                    </>
                  ) : (
                    <span>{t("login")}</span>
                  )}
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                {isHi ? "नए किसान हैं?" : "New farmer?"}{" "}
                <Link
                  to="/register"
                  className="font-semibold text-forest-700 dark:text-forest-400 hover:underline"
                >
                  {isHi ? "किसान खाता पंजीकृत करें" : "Register Farmer Account"}
                </Link>
              </p>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-forest-600 dark:text-forest-400" />
                <span>
                  {isHi
                    ? "सुरक्षित JWT प्रमाणीकरण • कोई आधार नंबर संग्रहीत नहीं"
                    : "Secured with JWT & bcrypt • No Aadhaar number stored"}
                </span>
              </div>
            </div>
          </section>

          {/* Right: Visual Highlight + Demo Quick Sign-In */}
          <aside className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-5">
            {/* Hero Visual Banner */}
            <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 h-36 sm:h-40">
              <img
                src="/images/hero-farmer.jpg"
                alt="KisanSlot digital agricultural procurement"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-900/75 to-forest-950/40 p-4 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-saffron-500 text-white">
                    {isHi ? "स्मार्ट मंडी प्लेटफॉर्म" : "Smart Mandi Platform"}
                  </span>
                  <span className="text-[11px] text-forest-100 font-medium">
                    {isHi ? "जीरो-वेट बुकिंग" : "Zero-Wait Booking"}
                  </span>
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold leading-snug">
                    {t("heroTitle")}
                  </h2>
                  <p className="text-[11px] text-forest-100/90 mt-1 line-clamp-2">
                    {t("tagline")}
                  </p>
                </div>
              </div>
            </div>

            {/* Demo Quick Sign-In */}
            <div className="flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-base font-extrabold">
                    {isHi ? "डेमो त्वरित साइन-इन" : "Demo Environment Quick Sign-In"}
                  </h2>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    {isHi ? "केवल डेमो" : "Demo Only"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3.5">
                  {isHi
                    ? "सीधे पोर्टल देखने के लिए नीचे किसी भी भूमिका पर क्लिक करें।"
                    : "Click any seeded role below to explore its dedicated portal immediately."}
                </p>

                <div className="space-y-2.5">
                  {DEMO_ACCOUNTS.map((acc) => {
                    const isHighlighted = selectedRole === acc.id;
                    const isBusy = submitting && activeDemoId === acc.identifier;
                    return (
                      <button
                        key={acc.identifier}
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setSelectedRole(acc.id);
                          setIdentifier(acc.identifier);
                          setPassword(acc.pass);
                          performLogin(acc.identifier, acc.pass, acc.identifier);
                        }}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 disabled:opacity-60 ${
                          isHighlighted
                            ? "border-forest-600 bg-forest-50/70 dark:bg-forest-950/30 ring-1 ring-forest-600/30"
                            : "border-slate-200 dark:border-slate-800 hover:border-forest-500 dark:hover:border-forest-500 hover:bg-forest-50/40 dark:hover:bg-forest-950/20"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${acc.badge}`}
                            >
                              {isHi ? acc.roleHi : acc.role}
                            </span>
                            <span className="text-sm font-bold truncate">
                              {acc.name} ({acc.location})
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                            Mobile: <span className="font-mono">{acc.identifier}</span> • Pass:{" "}
                            <span className="font-mono">{acc.pass}</span>
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-forest-700 dark:text-forest-400 shrink-0 inline-flex items-center gap-1">
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <span>{isHi ? "प्रवेश" : "Sign In"}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                {isHi
                  ? "नोट: सार्वजनिक पंजीकरण केवल किसान खाते बनाता है। स्टाफ, अधिकारी और एडमिन खाते व्यवस्थापक द्वारा बनाए जाते हैं।"
                  : "Note: Public self-registration creates farmer accounts only. Staff, Officer, and Admin roles are provisioned by an administrator."}
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
