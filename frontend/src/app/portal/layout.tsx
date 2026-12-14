import { PortalShell } from "@/components/layout/PortalShell";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SERVICIO MEDICO MERCAL — Portal del Empleado",
  description: "Portal de autogestión de salud para empleados de Mercal",
};

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PortalShell>{children}</PortalShell>;
}
