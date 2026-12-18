"use client";

import { MercalLogo } from "@/components/shared/MercalLogo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/modules/auth/auth.store";
import {
  BarChart3,
  CalendarClock,
  FileBox,
  GitBranch,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppSidebar() {
  const pathname = usePathname();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const user = useAuthStore((s) => s.user);

  // Seguridad Lógica strictly manages access, users, and security (no clinical data)
  const isSecurityRole = user?.role === "SEGURIDAD_LOGICA";
  const isDoctorRole = user?.role === "MEDICO";
  const isReceptionRole = user?.role === "RECEPCION";
  const isAnalystRole = user?.role === "ANALISTA";

  const navItems = isSecurityRole
    ? [
        {
          href: "/usuarios",
          label: "Gestión de Usuarios",
          icon: ShieldCheck,
          exact: false,
        },
        {
          href: "/auditoria",
          label: "Auditoría",
          icon: ScrollText,
          exact: false,
        },
      ]
    : isReceptionRole
      ? [
          {
            href: "/citas",
            label: "Citas Médicas",
            icon: CalendarClock,
            exact: false,
          },
        ]
      : isAnalystRole
        ? [
            {
              href: "/pacientes",
              label: "Pacientes",
              icon: Users,
              exact: false,
            },
          ]
        : isDoctorRole
          ? [
              {
                href: "/citas",
                label: "Citas Médicas",
                icon: CalendarClock,
                exact: false,
              },
              {
                href: "/pacientes",
                label: "Pacientes",
                icon: Users,
                exact: false,
              },
              {
                href: "/reposos",
                label: "Reposos",
                icon: FileBox,
                exact: false,
              },
              {
                href: "/auditoria",
                label: "Auditoría",
                icon: ScrollText,
                exact: false,
              },
            ]
          : [
              {
                href: "/",
                label: "Dashboard",
                icon: LayoutDashboard,
                exact: true,
              },
              {
                href: "/citas",
                label: "Citas Médicas",
                icon: CalendarClock,
                exact: false,
              },
              {
                href: "/pacientes",
                label: "Pacientes",
                icon: Users,
                exact: false,
              },
              {
                href: "/medicos",
                label: "Médicos",
                icon: Stethoscope,
                exact: false,
              },
              {
                href: "/reportes",
                label: "Reportes",
                icon: BarChart3,
                exact: false,
              },
              {
                href: "/reposos",
                label: "Reposos",
                icon: FileBox,
                exact: false,
              },
              {
                href: "/auditoria",
                label: "Auditoría",
                icon: ScrollText,
                exact: false,
              },
              ...(user?.role === "SUPERADMIN"
                ? [
                    {
                      href: "/usuarios",
                      label: "Gestión de Usuarios",
                      icon: ShieldCheck,
                      exact: false,
                    },
                    {
                      href: "/flujo-sistema",
                      label: "Flujo del Sistema",
                      icon: GitBranch,
                      exact: false,
                    },
                  ]
                : []),
            ];

  const isActive = (item: (typeof navItems)[0]) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(item.href + "/");
  };

  return (
    <Sidebar
      className="border-r border-slate-200 dark:border-slate-900 bg-white dark:bg-slate-950"
      collapsible="icon"
    >
      <SidebarHeader className="p-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <MercalLogo size={36} priority />
          {!collapsed && (
            <div className="overflow-hidden">
              <p className="text-slate-900 dark:text-white font-bold text-xs leading-tight">
                SERVICIO MEDICO MERCAL
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                Gestión Médica
              </p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-slate-400 dark:text-slate-500 text-xs font-semibold uppercase tracking-wider mb-2">
            Menú Principal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.label}
                      className={cn(
                        "transition-all duration-200 uppercase",
                        active
                          ? "bg-sky-50 dark:bg-linear-to-r dark:from-blue-600/30 dark:to-cyan-600/20 text-sky-700 dark:text-blue-300 hover:text-sky-800 dark:hover:text-blue-200 hover:bg-sky-100/80 dark:hover:bg-blue-600/30"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800",
                      )}
                    >
                      <Link href={item.href}>
                        <Icon
                          className={cn(
                            "w-4 h-4 shrink-0 transition-colors",
                            active
                              ? "text-blue-500 dark:text-blue-400"
                              : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300",
                          )}
                        />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-slate-200 dark:border-slate-800">
        {!collapsed && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center tabular-nums">
            Mercal C.A. · v0.1.0
          </p>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
