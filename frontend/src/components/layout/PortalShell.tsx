"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/modules/auth/auth.store";
import { ForcePasswordChangeModal } from "@/components/auth/ForcePasswordChangeModal";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { PortalSidebar } from "./PortalSidebar";
import { PortalHeader } from "./PortalHeader";

export function PortalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, user, isHydrated } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;

    if (!isAuthenticated) {
      router.replace("/login");
    } else if (user?.role !== "EMPLEADO") {
      router.replace("/");
    }
  }, [isHydrated, isAuthenticated, user, router]);

  if (!isHydrated || !isAuthenticated || user?.role !== "EMPLEADO") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-8 h-8 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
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
      <PortalSidebar />
      <SidebarInset className="bg-slate-50 dark:bg-slate-950 flex flex-col flex-1 min-w-0 overflow-hidden">
        <PortalHeader />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
