"use client";

import { MercalLogo } from "@/components/shared/MercalLogo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  FileBox,
  FileText,
  LayoutDashboard,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  {
    label: "Mi Resumen",
    href: "/portal",
    icon: LayoutDashboard,
  },
  {
    label: "Mis Citas",
    href: "/portal/citas",
    icon: CalendarDays,
  },
  {
    label: "Mi Expediente",
    href: "/portal/expediente",
    icon: FileText,
  },
  {
    label: "Reposos Médicos",
    href: "/portal/reposos",
    icon: FileBox,
  },
  {
    label: "Mi Perfil",
    href: "/portal/perfil",
    icon: User,
  },
];

export function PortalSidebar() {
  const pathname = usePathname();
  const { state } = useSidebar();

  const isCollapsed = state === "collapsed";

  return (
    <Sidebar
      className="border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      collapsible="icon"
    >
      <SidebarHeader className="p-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <MercalLogo size={36} priority />
          {!isCollapsed && (
            <div className="flex flex-col min-w-0 transition-opacity duration-200">
              <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                SERVICIO MEDICO MERCAL
              </span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 truncate">
                Portal del Empleado
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="p-3">
        <SidebarMenu>
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={active}
                  tooltip={item.label}
                  className={cn(
                    "transition-all duration-200",
                    active
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 font-medium"
                      : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200",
                  )}
                >
                  <Link href={item.href}>
                    <item.icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-slate-200 dark:border-slate-800">
        {!isCollapsed && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center tabular-nums">
            Mercal C.A. · v0.1.0
          </p>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
