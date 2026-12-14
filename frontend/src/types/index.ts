// ============================================================
// Global TypeScript Definitions — SaludMercal
// Aligned with PostgreSQL schema (backend-ready)
// ============================================================

// Auth / Session
export type UserRole =
  | "SUPERADMIN"
  | "SEGURIDAD_LOGICA"
  | "DESARROLLADOR"
  | "ADMIN"
  | "SUPERVISOR_AREA"
  | "ANALISTA"
  | "RECEPCION"
  | "MEDICO"
  | "EMPLEADO";

export interface SystemUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  must_change_password: boolean;
  password_expiration_months?: number;
  password_expires_at?: string | null;
  is_password_expired?: boolean;
  session_timeout_minutes?: number;
  national_id?: string | null;
  department?: string | null;
  patient_id?: number | null;
  location_id?: number | null;
  location?: {
    id: number;
    name: string;
    state?: string | null;
    is_headquarters?: boolean | null;
  } | null;
  last_login_at?: string | null;
  created_at?: string | null;
}

export interface AuthUser {
  id: string;
  cedula: string;
  nombre: string;
  apellido: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  departamento: string;
  patientId?: string;
  locationId?: number;
  locationName?: string;
  locationState?: string;
  isHeadquarters?: boolean;
  mustChangePassword?: boolean;
  isPasswordExpired?: boolean;
}

// Beneficiarios Familiares del Paciente
export type ParentescoBeneficiario =
  | "conyuge"
  | "hijo"
  | "hija"
  | "padre"
  | "madre";

export interface Beneficiario {
  id?: number | string;
  patient_id?: number | string;
  first_name: string;
  last_name: string;
  full_name?: string;
  relationship: ParentescoBeneficiario;
  relationship_label?: string;
  national_id?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  phone?: string | null;
  is_active?: boolean;
  _delete?: boolean;
}

// Paciente
export interface Paciente {
  id: string;
  cedula: string;
  nombre: string;
  apellido: string;
  departamento: string;
  telefono: string;
  email: string;
  fechaNacimiento: string | null; // ISO date string
  estado: "ACTIVO" | "INACTIVO";
  location?: {
    id: string;
    name: string;
    state?: string;
    is_headquarters?: boolean;
  };
  sede?: string;
  isHeadquarters?: boolean;
  /** Pertenece a otra sede y solo es visible aquí por comisión de servicio o cita. */
  enComision?: boolean;
  /** `directory`: nombre, cédula, nacimiento, cargo, departamento y sede vienen de la nómina y son de solo lectura. */
  fuente?: "directory" | "manual";
  empleoActivo?: boolean | null;
  lockedFields?: string[];
  cargo?: string;
  grupoSanguineo?: string;
  alergias?: string;
  contactoEmergenciaNombre?: string;
  contactoEmergenciaTelefono?: string;
  beneficiaries?: Beneficiario[];
  appointments?: Cita[];
  medical_leaves?: Reposo[];
}

// Examen médico (expediente del paciente)
export interface ExamenArchivo {
  id: string;
  nombre: string;
  mimeType: string;
  tamano: number; // bytes
}

export interface Examen {
  id: string;
  pacienteId: string;
  especialidadId: string;
  especialidadNombre: string;
  citaId?: string;
  titulo: string;
  fecha: string; // YYYY-MM-DD
  notas?: string;
  subidoPor?: string;
  archivos: ExamenArchivo[];
}

export type ReferenciaPrioridad = "normal" | "urgent";
export type ReferenciaEstado = "PENDIENTE" | "AGENDADA" | "CANCELADA";

export interface ReferenciaMedica {
  id: string;
  codigo: string;
  pacienteId: string;
  pacienteNombre: string;
  pacienteCedula: string;
  beneficiaryId?: string;
  beneficiaryNombre?: string;
  citaOrigenId?: string;
  medicoEmisorId: string;
  medicoEmisorNombre: string;
  especialidadDestinoId: string;
  especialidadDestinoNombre: string;
  citaDestinoId?: string;
  prioridad: ReferenciaPrioridad;
  estado: ReferenciaEstado;
  notas: string;
  agendadaEn?: string;
  creadoEn: string;
}

// Especialidad
export interface Especialidad {
  id: string;
  nombre: string;
  descripcion?: string;
  requiereReferencia?: boolean;
  requiereCita?: boolean;
}

// Medico
export interface Medico {
  id: string;
  cedula?: string;
  nombre: string;
  apellido: string;
  /** Especialidad principal (la usan las citas). */
  especialidadId: string;
  especialidadNombre: string;
  /** Todas las especialidades del médico (incluye la principal). */
  especialidadIds?: string[];
  especialidadesNombres?: string[];
  diasLaborables: number[]; // 0=Dom, 1=Lun, 2=Mar, 3=Mie, 4=Jue, 5=Vie, 6=Sab
  turno: "MANANA" | "TARDE" | "NOCTURNO";
  horaInicio?: string; // HH:mm
  horaFin?: string; // HH:mm
  cubiculo: string;
  telefono?: string;
  email?: string;
  activo: boolean;
  fotoPerfil?: string; // base64 data URL
  creadoEn?: string; // ISO datetime
}

// Estado de Cita
export type CitaEstado =
  | "PENDIENTE"
  | "CONFIRMADA"
  | "EN_ATENCION"
  | "COMPLETADA"
  | "CANCELADA";

// Datos del invitado en una cita de cortesía (familiar no directo)
export interface CitaCortesia {
  nombre: string;
  cedula: string;
  parentesco: string;
  notas?: string;
}

// Cita
export interface Cita {
  id: string;
  pacienteId: string;
  pacienteNombre: string;
  pacienteCedula: string;
  beneficiaryId?: string;
  beneficiary?: Beneficiario;
  medicoId: string;
  medicoNombre: string;
  especialidadId?: string;
  especialidad: string;
  fecha: string; // ISO date string  YYYY-MM-DD
  hora: string; // HH:mm
  estado: CitaEstado;
  modalidad?: "scheduled" | "walk_in";
  motivo: string;
  notas?: string;
  referralId?: string;
  esCortesia?: boolean;
  cortesia?: CitaCortesia;
  creadoEn: string; // ISO datetime
}

// Dashboard Metrics
export interface DashboardMetric {
  label: string;
  value: number | string;
  change?: number;
  changeType?: "up" | "down" | "neutral";
  icon?: string;
}

// Reposo Médico
export type ReposoEstado = "PENDIENTE" | "APROBADO" | "RECHAZADO";

export interface Reposo {
  id: string;
  empleadoId: string;
  empleadoNombre: string;
  fechaInicio: string; // YYYY-MM-DD
  fechaFin: string; // YYYY-MM-DD
  dias: number;
  diagnostico: string;
  medicoTratante: string;
  tipo: "LABORAL" | "ACCIDENTE" | "ENFERMEDAD" | "MATERNIDAD";
  estado: ReposoEstado;
  adjuntoBase64?: string; // Image or PDF
  creadoEn: string;
  notasAdmin?: string;
}
