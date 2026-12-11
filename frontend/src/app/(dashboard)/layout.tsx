import { DashboardShell } from "@/components/layout/DashboardShell";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SERVICIO MEDICO MERCAL C.A. — Sistema de Gestión Médica",
  description:
    "Panel de control del sistema de gestión de citas médicas de Mercal",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashboardShell>{children}</DashboardShell>;
}
