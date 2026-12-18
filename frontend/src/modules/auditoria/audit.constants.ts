import { ApiAuditLog } from "@/lib/api";

export interface EventStyle {
  label: string;
  color: string;
}

export const EVENT_META: Record<string, EventStyle> = {
  login: {
    label: "Inicio de sesión",
    color:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
  },
  logout: {
    label: "Cierre de sesión",
    color:
      "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
  },
  login_failed: {
    label: "Intento fallido",
    color:
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  },
  created: {
    label: "Registro",
    color:
      "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  },
  updated: {
    label: "Modificación",
    color:
      "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  },
  deleted: {
    label: "Eliminación",
    color:
      "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
  },
  approved: {
    label: "Aprobado",
    color:
      "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
  },
  rejected: {
    label: "Rechazado",
    color:
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
  },
  viewed: {
    label: "Visualización",
    color:
      "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
  },
  downloaded: {
    label: "Descarga",
    color:
      "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
  },
  directory_lookup: {
    label: "Consulta directorio",
    color:
      "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
  },
  accessed: {
    label: "Acceso emergencia",
    color:
      "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  },
};

export const ENTITY_LABELS: Record<string, string> = {
  User: "Usuario",
  Patient: "Paciente",
  PatientBeneficiary: "Beneficiario",
  Doctor: "Médico",
  Appointment: "Cita Médica",
  MedicalLeave: "Reposo Médico",
  MedicalReferral: "Referencia Médica",
  MedicalExam: "Examen Médico",
  ServiceCommission: "Comisión de Servicio",
  EmergencyAccess: "Acceso de Emergencia",
  EmployeeRecord: "Directorio de Empleados",
};

export type AuditCategoryKey = "all" | "sessions" | "changes" | "approvals";

export const AUDIT_CATEGORIES: {
  key: AuditCategoryKey;
  label: string;
  events: string;
}[] = [
  { key: "all", label: "Todos", events: "" },
  {
    key: "sessions",
    label: "Inicios de Sesión",
    events: "login,logout,login_failed",
  },
  {
    key: "changes",
    label: "Registros y Cambios",
    events: "created,updated,deleted",
  },
  {
    key: "approvals",
    label: "Aprobaciones y Rechazos",
    events: "approved,rejected",
  },
];

export const FIELD_LABELS: Record<string, string> = {
  name: "Nombre",
  username: "Usuario",
  email: "Correo",
  role: "Rol",
  is_active: "Activo",
  status: "Estado",
  location_id: "Sede (ID)",
  patient_id: "Paciente (ID)",
  doctor_id: "Médico (ID)",
  appointment_id: "Cita (ID)",
  start_date: "Fecha inicio",
  end_date: "Fecha fin",
  days: "Días",
  type: "Tipo",
  diagnosis: "Diagnóstico",
  review_notes: "Notas de revisión",
  reviewed_by: "Revisado por (ID)",
  reviewed_at: "Fecha revisión",
  scheduled_at: "Fecha programada",
  cancellation_reason: "Motivo de cancelación",
  notes: "Notas",
  login: "Credencial",
  reason: "Motivo",
  must_change_password: "Debe cambiar clave",
  password_changed_at: "Último cambio de clave",
  password_expires_at: "Expiración de clave",
  first_name: "Nombre",
  last_name: "Apellido",
  national_id: "Cédula",
  phone: "Teléfono",
};

export function getEventMeta(event: string): EventStyle {
  return (
    EVENT_META[event] ?? {
      label: event,
      color:
        "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
    }
  );
}

export function getEntityLabel(type: string): string {
  return ENTITY_LABELS[type] ?? type;
}

export function formatAuditDateTime(iso: string): {
  date: string;
  time: string;
} {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: iso, time: "" };
  }
  const date = d.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("es-VE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return { date, time };
}

export function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Sí" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function summarizeAuditEntry(log: ApiAuditLog): string {
  const entity = getEntityLabel(log.auditable_type);

  if (log.event === "login") {
    const loginUsed = log.new_values?.login;
    return loginUsed
      ? `Sesión iniciada con "${String(loginUsed)}"`
      : "Inicio de sesión exitoso";
  }
  if (log.event === "logout") {
    return "Cierre de sesión voluntario";
  }
  if (log.event === "login_failed") {
    const loginUsed = log.new_values?.login;
    return loginUsed
      ? `Intento fallido para "${String(loginUsed)}"`
      : "Intento de inicio de sesión fallido";
  }
  if (log.event === "approved") {
    return `${entity} #${log.auditable_id} aprobado`;
  }
  if (log.event === "rejected") {
    const notes = log.new_values?.review_notes;
    return notes
      ? `${entity} #${log.auditable_id} rechazado (${String(notes)})`
      : `${entity} #${log.auditable_id} rechazado`;
  }
  if (log.event === "created") {
    return `Nuevo registro de ${entity} #${log.auditable_id}`;
  }
  if (log.event === "updated") {
    const keys = Object.keys(log.new_values ?? {});
    if (keys.length === 0) return `Actualización de ${entity} #${log.auditable_id}`;
    const labels = keys.slice(0, 3).map((k) => FIELD_LABELS[k] ?? k);
    const extra = keys.length > 3 ? ` (+${keys.length - 3})` : "";
    return `Cambios en: ${labels.join(", ")}${extra}`;
  }
  if (log.event === "deleted") {
    return `Eliminación de ${entity} #${log.auditable_id}`;
  }
  return `${getEventMeta(log.event).label} en ${entity} #${log.auditable_id}`;
}
