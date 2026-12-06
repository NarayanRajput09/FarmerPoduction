import React, { useEffect, useState } from "react";
import { Building2, CalendarCheck, Database, Server, Users } from "lucide-react";
import { PortalLayout } from "../../components/layout/PortalLayout";
import { StatusBadge } from "../../components/common/StatusBadge";
import { api } from "../../services/api";

interface AdminDashData {
  total_users: number;
  farmer_accounts: number;
  staff_accounts: number;
  officer_accounts: number;
  admin_accounts: number;
  procurement_centres: number;
  active_bookings: number;
  system_health: {
    database: string;
    database_engine: string;
    cache_backend: string;
    environment: string;
  };
}

export const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<AdminDashData | null>(null);

  useEffect(() => {
    api.get<AdminDashData>("/admin/dashboard").then((res) => setData(res.data));
  }, []);

  return (
    <PortalLayout title="Super Admin System Overview">
      <div className="space-y-6">
        {data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Total Accounts</span>
                  <Users className="w-4 h-4 text-forest-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{data.total_users}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {data.farmer_accounts} farmers • {data.staff_accounts} staff •{" "}
                  {data.officer_accounts} officers
                </p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Procurement Centres</span>
                  <Building2 className="w-4 h-4 text-forest-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{data.procurement_centres}</p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Active Slot Bookings</span>
                  <CalendarCheck className="w-4 h-4 text-forest-600" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{data.active_bookings}</p>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Database Status</span>
                  <Database className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="mt-2">
                  <StatusBadge status={data.system_health.database === "healthy" ? "SUCCESS" : "FAILED"} />
                </div>
                <p className="text-xs text-slate-500 mt-1.5">{data.system_health.database_engine}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Server className="w-4 h-4 text-forest-600" />
                <span>Runtime Infrastructure Diagnostics</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">Database Engine</p>
                  <p className="font-bold mt-1">{data.system_health.database_engine}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">Cache & Revocation Store</p>
                  <p className="font-bold mt-1">{data.system_health.cache_backend}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-slate-200 dark:border-slate-700">
                  <p className="text-slate-500">Environment Mode</p>
                  <p className="font-bold mt-1 uppercase">{data.system_health.environment}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
};
