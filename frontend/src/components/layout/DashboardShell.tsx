"use client";

import { AppSidebar } from "@/components/layout/AppSidebar";
import { Header } from "@/components/layout/Header";
import { ForcePasswordChangeModal } from "@/components/auth/ForcePasswordChangeModal";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { useAuthStore } from "@/modules/auth/auth.store";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const DOCTOR_ALLOWED_PREFIXES = ["/citas", "/pacientes", "/reposos"] as const;
const RECEPTION_ALLOWED_PREFIXES = ["/citas"] as const;
const ANALYST_ALLOWED_PREFIXES = ["/pacientes"] as const;
const SECURITY_ALLOWED_PREFIXES = ["/usuarios", "/auditoria"] as const;

function matchesAllowedPrefix(
  pathname: string,
  prefixes: readonly string[],
): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user, isHydrated } = useAuthStore();

  const doctorBlocked =
    user?.role === "MEDICO" &&
    !matchesAllowedPrefix(pathname, DOCTOR_ALLOWED_PREFIXES);
  const receptionBlocked =
    user?.role === "RECEPCION" &&
    !matchesAllowedPrefix(pathname, RECEPTION_ALLOWED_PREFIXES);
  const analystBlocked =
    user?.role === "ANALISTA" &&
    !matchesAllowedPrefix(pathname, ANALYST_ALLOWED_PREFIXES);
  const securityBlocked =
    user?.role === "SEGURIDAD_LOGICA" &&
    !matchesAllowedPrefix(pathname, SECURITY_ALLOWED_PREFIXES);
  const usersModuleBlocked =
    user !== null &&
    user.role !== "SEGURIDAD_LOGICA" &&
    user.role !== "SUPERADMIN" &&
    (pathname === "/usuarios" || pathname.startsWith("/usuarios/"));
  const flowModuleBlocked =
    user !== null &&
    user.role !== "SUPERADMIN" &&
    (pathname === "/flujo-sistema" || pathname.startsWith("/flujo-sistema/"));

  useEffect(() => {
    if (!isHydrated) return;

    if (!isAuthenticated) {
      router.replace("/login");
    } else if (user?.role === "EMPLEADO") {
      router.replace("/portal");
    } else if (securityBlocked) {
      router.replace("/usuarios");
    } else if (doctorBlocked || receptionBlocked) {
      router.replace("/citas");
    } else if (analystBlocked) {
      router.replace("/pacientes");
    } else if (usersModuleBlocked || flowModuleBlocked) {
      router.replace("/");
    }
  }, [
    isHydrated,
    isAuthenticated,
    user,
    router,
    pathname,
    doctorBlocked,
    receptionBlocked,
    analystBlocked,
    securityBlocked,
    usersModuleBlocked,
    flowModuleBlocked,
  ]);

  if (
    !isHydrated ||
    !isAuthenticated ||
    user?.role === "EMPLEADO" ||
    securityBlocked ||
    doctorBlocked ||
    receptionBlocked ||
    analystBlocked ||
    usersModuleBlocked ||
    flowModuleBlocked
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (user?.mustChangePassword || user?.isPasswordExpired) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <ForcePasswordChangeModal />
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <AppSidebar />
      <SidebarInset className="bg-slate-50 dark:bg-slate-950 flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
