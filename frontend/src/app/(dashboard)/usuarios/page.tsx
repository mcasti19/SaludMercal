import { UsuariosContent } from "@/modules/usuarios/UsuariosContent";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gestión de Usuarios y Accesos — SERVICIO MEDICO MERCAL C.A.",
  description: "Administración de usuarios, roles, políticas de seguridad y credenciales en SERVICIO MEDICO MERCAL C.A.",
};

export default function UsuariosPage() {
  return <UsuariosContent />;
}
