import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Lock, Phone, Sprout } from "lucide-react";
import { getRoleHomePath, useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../services/api";

const DEMO_ACCOUNTS = [
  {
    role: "Farmer",
    name: "Ramesh Patel (Bhopal)",
    identifier: "9876543210",
    pass: "Farmer@123",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  },
  {
    role: "Centre Staff",
    name: "Anil Sharma (Karond Mandi)",
    identifier: "9876543220",
    pass: "Staff@123",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  },
  {
    role: "Gov Officer",
    name: "Dr. Rajesh Deshmukh",
    identifier: "9876543230",
    pass: "Officer@123",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  },
  {
    role: "Super Admin",
    name: "Vikram Singh",
    identifier: "9876543240",
    pass: "Admin@123",
    badge: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (id: string, pwd: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(id, pwd);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Sign in failed. Please check credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(identifier, password);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-10 px-4">
      <div className="max-w-4xl w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-forest-700 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Login Card */}
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-10 h-10 rounded-xl bg-forest-700 text-white flex items-center justify-center">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold">Sign In to KisanSlot</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Access Farmer, Staff, Officer, or Admin Portal
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mobile Number or Email
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-forest-700 dark:text-forest-400 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-forest-700 hover:bg-forest-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-5 text-center">
              New farmer?{" "}
              <Link
                to="/register"
                className="font-semibold text-forest-700 dark:text-forest-400 hover:underline"
              >
                Register Farmer Account
              </Link>
            </p>
          </div>

          {/* Demo Accounts Quick Login */}
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-extrabold">Demo Environment Quick Sign-In</h2>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  Demo Only
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Click any seeded role below to explore its dedicated portal immediately.
              </p>

              <div className="space-y-2.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.identifier}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setIdentifier(acc.identifier);
                      setPassword(acc.pass);
                      performLogin(acc.identifier, acc.pass);
                    }}
                    className="w-full text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-forest-500 dark:hover:border-forest-500 hover:bg-forest-50/40 dark:hover:bg-forest-950/20 transition-all flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${acc.badge}`}>
                          {acc.role}
                        </span>
                        <span className="text-sm font-bold">{acc.name}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Mobile: <span className="font-mono">{acc.identifier}</span> • Pass:{" "}
                        <span className="font-mono">{acc.pass}</span>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-forest-700 dark:text-forest-400">
                      Sign In →
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              Note: Public self-registration creates farmer accounts only. Staff, Officer, and Admin
              roles are provisioned by an administrator.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
