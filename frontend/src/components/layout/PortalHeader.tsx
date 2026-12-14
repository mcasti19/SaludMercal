"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { MercalLogo } from "@/components/shared/MercalLogo";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/modules/auth/auth.store";
import {
  Calendar,
  ChevronDown,
  HeartPulse,
  LogOut,
  User,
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

export function PortalHeader() {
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
      <div className="flex items-center gap-3 min-w-0">
        <SidebarTrigger className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl" />
        <MercalLogo size={28} className="md:hidden shrink-0" />

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium shrink-0">
          <HeartPulse className="w-3.5 h-3.5" />
          <span>Portal del Trabajador</span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 pl-3 border-l border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 capitalize">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <span>{formatHeaderDate()}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <ThemeToggle />

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:block" />

        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 transition-all cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-linear-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
              {initials}
            </div>
            <div className="text-left hidden sm:block max-w-[170px]">
              <p className="text-slate-900 dark:text-white text-xs font-semibold leading-tight truncate">
                {user?.nombre} {user?.apellido}
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-tight truncate">
                Empleado
              </p>
            </div>
            <ChevronDown
              className={cn(
                "w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-200",
                menuOpen && "rotate-180",
              )}
            />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-xl shadow-black/10 dark:shadow-black/40 border border-slate-200 dark:border-slate-800 overflow-hidden z-20">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
                  <p className="text-slate-900 dark:text-white text-sm font-semibold truncate">
                    {user?.nombre} {user?.apellido}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-xs truncate">
                    {user?.email}
                  </p>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      router.push("/portal/perfil");
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-400" />
                    Mi Perfil
                  </button>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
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
