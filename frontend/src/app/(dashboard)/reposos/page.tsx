import { AdminRepososContent } from "@/modules/reposos/AdminRepososContent";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Auditoría de Reposos | SERVICIO MEDICO MERCAL C.A.",
  description: "Revisión y validación de reposos médicos de empleados",
};

export default function RepososAdminPage() {
  return <AdminRepososContent />;
}
