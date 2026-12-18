import { FlujoSistemaContent } from "@/modules/flujo/FlujoSistemaContent";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Flujo del Sistema | SERVICIO MEDICO MERCAL C.A.",
  description:
    "Diagrama de flujo interactivo de los procesos, roles y reglas de negocio de SaludMercal.",
};

export default function FlujoSistemaPage() {
  return <FlujoSistemaContent />;
}
