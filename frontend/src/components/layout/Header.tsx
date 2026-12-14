"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { EmergencyAccessButton } from "@/components/layout/EmergencyAccessButton";
import { MercalLogo } from "@/components/shared/MercalLogo";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/modules/auth/auth.store";
import {
  Building2,
  Calendar,
  ChevronDown,
  Globe,
  LogOut,
  MapPin,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

function formatHeaderDate(): string {
  return new Intl.DateTimeFormat("es-VE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());
}

export function Header() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const initials = user
    ? `${user.nombre?.[0] ?? ""}${user.apellido?.[0] ?? ""}`.toUpperCase() ||
      "U"
    : "??";

  return (
    <header className="h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between px-4 sm:px-6 shrink-0 z-20">
      {/* Left side: Trigger + Scope + Date */}
      <div className="flex items-center gap-3 min-w-0">
        <SidebarTrigger className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl" />
        <MercalLogo size={28} className="md:hidden shrink-0" />

        {/* Location / Scope Badge */}
        {user && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 text-xs shrink-0">
            {user.role === "SUPERADMIN" ? (
              <span className="flex items-center gap-1.5 text-blue-600 dark:text-cyan-400 font-medium">
                <Globe className="w-3.5 h-3.5" />
                <span>Ámbito Nacional</span>
              </span>
            ) : user.isHeadquarters ? (
              <span className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 font-medium">
                <Building2 className="w-3.5 h-3.5 text-blue-500" />
                <span>Sede Central</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                <span>{user.locationName ?? "Sede Regional"}</span>
              </span>
            )}
          </div>
        )}

        <div className="hidden md:flex items-center gap-1.5 pl-3 border-l border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 capitalize">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{formatHeaderDate()}</span>
        </div>
      </div>

      {/* Right side: Controls & User Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        {user?.role === "DESARROLLADOR" && <EmergencyAccessButton />}
        <ThemeToggle />

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:block" />

        {/* User menu */}
        <div className="relative">
          <button
            id="header-user-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 transition-all cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-linear-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white text-xs font-bold shadow-xs shrink-0">
              {initials}
            </div>
            <div className="text-left hidden sm:block max-w-[170px]">
              <p className="text-slate-900 dark:text-white text-xs font-semibold leading-tight truncate">
                {user?.nombre} {user?.apellido}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-tight truncate">
                {user?.roleLabel}
              </p>
            </div>
            <ChevronDown
              className={cn(
                "w-3.5 h-3.5 text-slate-500 dark:text-slate-400 transition-transform duration-200",
                menuOpen && "rotate-180",
              )}
            />
          </button>

          {/* Dropdown */}
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl shadow-black/10 dark:shadow-black/40 z-20 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-900 dark:text-white text-sm font-semibold truncate">
                        {user?.nombre} {user?.apellido}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 text-xs truncate">
                        {user?.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 text-[11px] font-medium">
                      {user?.roleLabel}
                    </span>
                    {user?.isHeadquarters ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                        <Building2 className="w-3 h-3 text-blue-500" />
                        Sede Central
                      </span>
                    ) : user?.locationName ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                        <MapPin className="w-3 h-3 text-emerald-500" />
                        {user.locationName}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    id="header-logout-btn"
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-2 rounded-xl text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 text-sm font-medium transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Cerrar Sesión
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
