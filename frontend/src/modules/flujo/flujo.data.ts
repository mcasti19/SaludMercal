export type FlowAccent =
  | "blue"
  | "cyan"
  | "emerald"
  | "amber"
  | "purple"
  | "rose"
  | "indigo"
  | "slate";

export type FlowNodeKind = "start" | "process" | "decision" | "data" | "end";

export interface FlowNode {
  id: string;
  label: string;
  sublabel?: string;
  kind: FlowNodeKind;
  accent: FlowAccent;
  /** Position on a 1000 x 560 virtual canvas */
  x: number;
  y: number;
  width?: number;
  height?: number;
  roles: string[];
  description: string;
  rules: string[];
  technicalRefs: string[];
  routeHref?: string;
  routeLabel?: string;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  /** Optional anchor overrides: top | right | bottom | left */
  fromSide?: "top" | "right" | "bottom" | "left";
  toSide?: "top" | "right" | "bottom" | "left";
}

export interface FlowDiagram {
  id: string;
  title: string;
  shortTitle: string;
  summary: string;
  width: number;
  height: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export const SYSTEM_ROLES = [
  "Todos",
  "SuperAdmin",
  "Seguridad Lógica",
  "Admin de Sede",
  "Supervisor de Área",
  "Médico",
  "Recepción",
  "Analista",
  "Empleado",
  "Desarrollador",
] as const;

export type SystemRoleFilter = (typeof SYSTEM_ROLES)[number];

export const FLOW_DIAGRAMS: FlowDiagram[] = [
  {
    id: "macro",
    title: "Arquitectura General del Sistema",
    shortTitle: "Vista Macro",
    summary:
      "Relación entre la vista corporativa de solo lectura (employees_mercal), la base de datos interna de SaludMercal y los flujos principales por rol.",
    width: 1020,
    height: 540,
    nodes: [
      {
        id: "vista-central",
        label: "Vista employees_mercal",
        sublabel: "PostgreSQL · Solo lectura",
        kind: "data",
        accent: "cyan",
        x: 40,
        y: 215,
        width: 210,
        height: 84,
        roles: ["SuperAdmin", "Seguridad Lógica", "Supervisor de Área", "Admin de Sede"],
        description:
          "Fuente única de identidad de empleados en el servidor corporativo (10.30.22.231). Solo se consulta para traer cédula, nombre completo, unidad administrativa, dependencia, cargo y estatus activo.",
        rules: [
          "Conexión `central` estrictamente de solo lectura (SELECT).",
          "La dependencia se mapea automáticamente a las 24 sedes o Sede Central mediante SedeResolver.",
          "Todas las operaciones transaccionales del sistema van a la BD interna `saludmercal`.",
        ],
        technicalRefs: ["CentralEmployeeDirectory", "SedeResolver", "php artisan directory:check"],
      },
      {
        id: "gestion-usuarios",
        label: "Gestión de Usuarios",
        sublabel: "Alta por cédula y rol",
        kind: "process",
        accent: "indigo",
        x: 320,
        y: 60,
        width: 200,
        height: 76,
        roles: ["SuperAdmin", "Seguridad Lógica"],
        description:
          "SuperAdmin y Seguridad Lógica crean cuentas buscando por cédula en la nómina, asignando correo @mercal.gob.ve, rol y políticas de expiración.",
        rules: [
          "SuperAdmin es invisible e intocable para todos los demás roles.",
          "Contraseña inicial = dígitos de la cédula, con cambio obligatorio al primer ingreso.",
          "Si el rol es Médico, se crea automáticamente su perfil en `doctors`.",
        ],
        technicalRefs: ["POST /v1/users/directory-lookup", "UserDirectoryService"],
        routeHref: "/usuarios",
        routeLabel: "Ir a Gestión de Usuarios",
      },
      {
        id: "medicos-esp",
        label: "Médicos y Especialidades",
        sublabel: "Catálogo, turnos y áreas",
        kind: "process",
        accent: "blue",
        x: 610,
        y: 60,
        width: 210,
        height: 76,
        roles: ["SuperAdmin", "Supervisor de Área", "Admin de Sede"],
        description:
          "El Supervisor de Área crea especialidades dinámicas (aparte de Medicina General) y configura especialidades, horarios y consultorio de los médicos.",
        rules: [
          "Medicina General es la especialidad base por orden de llegada.",
          "Los médicos nacen sin especialidad desde Usuarios hasta que el Supervisor los configura.",
        ],
        technicalRefs: ["POST /v1/specialties", "PUT /v1/doctors/{id}"],
        routeHref: "/medicos",
        routeLabel: "Ir a Médicos",
      },
      {
        id: "pacientes-exp",
        label: "Pacientes y Expedientes",
        sublabel: "Nómina, grupo familiar y sedes",
        kind: "process",
        accent: "emerald",
        x: 320,
        y: 220,
        width: 210,
        height: 78,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Analista", "Médico"],
        description:
          "Los expedientes se abren bajo demanda desde la nómina corporativa, manteniendo sincronizada la identidad laboral y permitiendo gestionar beneficiarios y comisiones de servicio.",
        rules: [
          "Grupo Caracas (Sede Central, Capital, Vargas, Miranda) comparte visibilidad.",
          "Comisiones de servicio habilitan atención temporal en otra sede sin perder la sede de origen.",
          "Analista gestiona exclusivamente el grupo familiar (beneficiarios).",
        ],
        technicalRefs: ["POST /v1/patients/from-directory", "ServiceCommissionController"],
        routeHref: "/pacientes",
        routeLabel: "Ir a Pacientes",
      },
      {
        id: "citas-atencion",
        label: "Citas y Atención Clínica",
        sublabel: "Walk-in, agenda, PDF e historial",
        kind: "process",
        accent: "blue",
        x: 610,
        y: 220,
        width: 210,
        height: 78,
        roles: ["SuperAdmin", "Admin de Sede", "Recepción", "Médico", "Empleado"],
        description:
          "Gestiona consultas por orden de llegada (Medicina General), citas programadas con referencia médica, citas de cortesía, evolución de estados, informes PDF y exámenes.",
        rules: [
          "Máquina de estados estricta: Pendiente → Confirmada → En Atención → Completada.",
          "Especialidades con `requires_referral` exigen referencia médica previa.",
        ],
        technicalRefs: ["AppointmentService", "MedicalReferralController", "MedicalExamController"],
        routeHref: "/citas",
        routeLabel: "Ir a Citas Médicas",
      },
      {
        id: "reposos",
        label: "Reposos Médicos",
        sublabel: "Carga, escaneo y aprobación",
        kind: "process",
        accent: "amber",
        x: 320,
        y: 385,
        width: 210,
        height: 76,
        roles: ["SuperAdmin", "Supervisor de Área", "Médico", "Recepción", "Empleado"],
        description:
          "Registro de reposos desde citas completadas o carga de reposo manuscrito escaneado con adjunto obligatorio, sujetos a revisión del Supervisor de Área.",
        rules: [
          "Solo el Supervisor de Área puede aprobar o rechazar reposos.",
          "Tipos: ocupacional, accidente, enfermedad común y maternidad.",
        ],
        technicalRefs: ["MedicalLeaveController", "POST /v1/medical-leaves/{id}/review"],
        routeHref: "/reposos",
        routeLabel: "Ir a Reposos",
      },
      {
        id: "reportes-auditoria",
        label: "Reportes y Auditoría",
        sublabel: "Analítica, PDF/XLSX y Break-Glass",
        kind: "end",
        accent: "purple",
        x: 610,
        y: 385,
        width: 210,
        height: 76,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Desarrollador"],
        description:
          "Consolidado mensual/anual de citas, atenciones en otras sedes y reposos con exportación a PDF, XLSX y CSV, además de bitácora AuditLog y acceso de emergencia.",
        rules: [
          "Desarrollador opera en modo solo lectura y requiere EmergencyAccess justificado para datos clínicos.",
          "Toda consulta al directorio y descarga de exámenes queda auditada.",
        ],
        technicalRefs: ["ReportController", "AuditLogController", "EmergencyAccessController"],
        routeHref: "/reportes",
        routeLabel: "Ir a Reportes",
      },
      {
        id: "portal-emp",
        label: "Portal del Trabajador",
        sublabel: "Autogestión del empleado",
        kind: "end",
        accent: "emerald",
        x: 860,
        y: 220,
        width: 140,
        height: 78,
        roles: ["Empleado"],
        description:
          "Portal exclusivo para empleados con rol `employee`: solicitud de citas, visualización de expediente propio, exámenes, reposos y grupo familiar.",
        rules: [
          "Solo accede a sus propios registros y beneficiarios.",
          "Aislado del panel administrativo mediante PortalShell.",
        ],
        technicalRefs: ["/portal", "PortalShell"],
      },
    ],
    edges: [
      { id: "e1", from: "vista-central", to: "gestion-usuarios", label: "Cédula", fromSide: "top", toSide: "left" },
      { id: "e2", from: "vista-central", to: "pacientes-exp", label: "Datos laborales", fromSide: "right", toSide: "left" },
      { id: "e3", from: "gestion-usuarios", to: "medicos-esp", label: "Si rol = Médico", fromSide: "right", toSide: "left" },
      { id: "e4", from: "medicos-esp", to: "citas-atencion", label: "Agenda activa", fromSide: "bottom", toSide: "top" },
      { id: "e5", from: "pacientes-exp", to: "citas-atencion", label: "Expediente", fromSide: "right", toSide: "left" },
      { id: "e6", from: "citas-atencion", to: "reposos", label: "Cita completada", fromSide: "bottom", toSide: "right" },
      { id: "e7", from: "citas-atencion", to: "reportes-auditoria", label: "Métricas", fromSide: "bottom", toSide: "top" },
      { id: "e8", from: "reposos", to: "reportes-auditoria", label: "Estadísticas", fromSide: "right", toSide: "left" },
      { id: "e9", from: "citas-atencion", to: "portal-emp", label: "Autogestión", fromSide: "right", toSide: "left" },
    ],
  },
  {
    id: "onboarding",
    title: "Onboarding, Usuarios y Médicos",
    shortTitle: "Usuarios y Médicos",
    summary:
      "Flujo completo desde la consulta en la nómina corporativa hasta el primer inicio de sesión con cambio obligatorio de contraseña y configuración clínica del médico.",
    width: 1020,
    height: 540,
    nodes: [
      {
        id: "u-inicio",
        label: "1. Buscar por Cédula",
        sublabel: "POST /users/directory-lookup",
        kind: "start",
        accent: "blue",
        x: 40,
        y: 220,
        width: 185,
        height: 76,
        roles: ["SuperAdmin", "Seguridad Lógica"],
        description:
          "En Gestión de Usuarios se ingresa la cédula (V- o E-). El backend consulta `employees_mercal` normalizando dígitos.",
        rules: [
          "Valida que el empleado exista y esté activo (`is_active = true`).",
          "Rechaza si ya posee una cuenta registrada en el sistema.",
        ],
        technicalRefs: ["UserDirectoryController@lookup", "PersonName::split"],
        routeHref: "/usuarios",
        routeLabel: "Abrir Usuarios",
      },
      {
        id: "u-crear",
        label: "2. Crear Cuenta",
        sublabel: "Correo @mercal.gob.ve + Rol",
        kind: "process",
        accent: "indigo",
        x: 265,
        y: 220,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Seguridad Lógica"],
        description:
          "Se asigna el correo institucional, se autogenera `username` con la parte local, se fija la sede sugerida, políticas de expiración y el rol.",
        rules: [
          "Contraseña inicial predeterminada = dígitos de la cédula (excepción controlada).",
          "Marca `must_change_password = true` automáticamente.",
          "Si tiene expediente previo sin usuario, lo vincula; si es `employee`, abre su expediente.",
        ],
        technicalRefs: ["UserDirectoryService@create", "UserRequest"],
      },
      {
        id: "u-login",
        label: "3. Primer Login",
        sublabel: "Usuario + clave cédula",
        kind: "process",
        accent: "cyan",
        x: 500,
        y: 220,
        width: 185,
        height: 76,
        roles: ["SuperAdmin", "Seguridad Lógica", "Admin de Sede", "Supervisor de Área", "Médico", "Recepción", "Analista", "Empleado"],
        description:
          "El usuario ingresa solo la parte previa a `@mercal.gob.ve` (el dominio se agrega automáticamente) y su cédula como clave temporal.",
        rules: [
          "El login entrega el token Sanctum, pero `DashboardShell` y `PortalShell` bloquean toda navegación hasta cambiar la clave.",
        ],
        technicalRefs: ["POST /v1/auth/login", "ForcePasswordChangeModal"],
      },
      {
        id: "u-clave",
        label: "4. Cambio Obligatorio",
        sublabel: "Checklist de política",
        kind: "decision",
        accent: "amber",
        x: 500,
        y: 380,
        width: 185,
        height: 78,
        roles: ["SuperAdmin", "Seguridad Lógica", "Admin de Sede", "Supervisor de Área", "Médico", "Recepción", "Analista", "Empleado"],
        description:
          "Modal bloqueante en el mismo login que verifica en tiempo real: ≥8 caracteres, mayúscula, minúscula, número, distinta a la actual y confirmación.",
        rules: [
          "Middleware `password.changed` en backend impide acceder a cualquier endpoint clínico mientras `must_change_password` sea true.",
        ],
        technicalRefs: ["POST /v1/auth/change-password", "EnsurePasswordChanged"],
      },
      {
        id: "u-es-medico",
        label: "¿Rol = Médico?",
        sublabel: "Bifurcación automática",
        kind: "decision",
        accent: "purple",
        x: 740,
        y: 220,
        width: 165,
        height: 76,
        roles: ["SuperAdmin", "Seguridad Lógica", "Supervisor de Área"],
        description:
          "Al crearse un usuario con rol `doctor`, `UserDirectoryService::ensureDoctorProfile` genera automáticamente la ficha en la tabla `doctors`.",
        rules: [
          "El médico queda en estado 'Pendiente de especialidades' (`specialty_id = null`).",
        ],
        technicalRefs: ["UserDirectoryService::ensureDoctorProfile"],
      },
      {
        id: "u-staff",
        label: "Acceso por Rol",
        sublabel: "Panel Staff o Portal",
        kind: "end",
        accent: "emerald",
        x: 740,
        y: 380,
        width: 165,
        height: 78,
        roles: ["Admin de Sede", "Supervisor de Área", "Recepción", "Analista", "Empleado"],
        description:
          "Cada rol es dirigido a su área permitida: Empleado → `/portal`, Recepción → `/citas`, Analista → `/pacientes`, SuperAdmin/Admin/Supervisor → `/`.",
        rules: [
          "Seguridad Lógica solo accede a `/usuarios`.",
          "SuperAdmin accede a todo el sistema incluido `/flujo-sistema`.",
        ],
        technicalRefs: ["getRedirectPath", "DashboardShell", "PortalShell"],
      },
      {
        id: "u-supervisor",
        label: "5. Config. en Médicos",
        sublabel: "Especialidades y turnos",
        kind: "process",
        accent: "blue",
        x: 730,
        y: 55,
        width: 190,
        height: 76,
        roles: ["SuperAdmin", "Supervisor de Área", "Admin de Sede"],
        description:
          "El Supervisor de Área crea especialidades si hace falta (`Nueva Especialidad`) y edita la ficha del médico para asignarle especialidades, días, turnos y consultorio.",
        rules: [
          "Una vez configurado con especialidades y horarios, aparece disponible para agendar citas.",
        ],
        technicalRefs: ["PUT /v1/doctors/{id}", "POST /v1/specialties"],
        routeHref: "/medicos",
        routeLabel: "Abrir Médicos",
      },
    ],
    edges: [
      { id: "u1", from: "u-inicio", to: "u-crear", label: "Disponible", fromSide: "right", toSide: "left" },
      { id: "u2", from: "u-crear", to: "u-login", label: "Credenciales", fromSide: "right", toSide: "left" },
      { id: "u3", from: "u-login", to: "u-clave", label: "1er ingreso", fromSide: "bottom", toSide: "top" },
      { id: "u4", from: "u-clave", to: "u-es-medico", label: "Clave válida", fromSide: "right", toSide: "bottom" },
      { id: "u5", from: "u-es-medico", to: "u-supervisor", label: "Sí (Médico)", fromSide: "top", toSide: "bottom" },
      { id: "u6", from: "u-es-medico", to: "u-staff", label: "Otros roles", fromSide: "bottom", toSide: "top" },
      { id: "u7", from: "u-supervisor", to: "u-staff", label: "Habilitado", fromSide: "right", toSide: "right", dashed: true },
    ],
  },
  {
    id: "pacientes",
    title: "Pacientes, Sedes y Comisiones de Servicio",
    shortTitle: "Pacientes y Sedes",
    summary:
      "Apertura de expedientes desde la nómina corporativa, aislamiento territorial por sede/grupo Caracas y manejo de comisiones de servicio temporales.",
    width: 1020,
    height: 540,
    nodes: [
      {
        id: "p-lookup",
        label: "Buscar Empleado",
        sublabel: "POST /patients/directory-lookup",
        kind: "start",
        accent: "blue",
        x: 40,
        y: 215,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Analista"],
        description:
          "El personal autorizado busca al trabajador por cédula. El sistema verifica si ya tiene expediente local o si existe en `employees_mercal`.",
        rules: [
          "Toda consulta queda registrada en `audit_logs` (event = `directory_lookup`) y limitada por rate limit (`throttle:directory`).",
        ],
        technicalRefs: ["PatientDirectoryController@lookup"],
        routeHref: "/pacientes",
        routeLabel: "Ir a Pacientes",
      },
      {
        id: "p-sede",
        label: "¿Misma Sede o Grupo?",
        sublabel: "LocationScope / Grupo Caracas",
        kind: "decision",
        accent: "purple",
        x: 290,
        y: 215,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Analista"],
        description:
          "`SedeResolver` deduce la sede desde `dependence`. Se compara contra las sedes accesibles del usuario (incluyendo el grupo compartido Caracas).",
        rules: [
          "Grupo Caracas: Sede Central, Capital, Vargas (La Guaira) y Miranda comparten pacientes y médicos.",
          "Si pertenece a otro estado, retorna estado `other_sede`.",
        ],
        technicalRefs: ["SedeResolver", "User::accessibleLocationIds"],
      },
      {
        id: "p-abrir",
        label: "Abrir Expediente",
        sublabel: "Snapshot de nómina",
        kind: "process",
        accent: "emerald",
        x: 545,
        y: 110,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área"],
        description:
          "Crea el registro en `patients` con `source = 'directory'`. Bloquea edición manual de campos provenientes de nómina.",
        rules: [
          "La fecha de nacimiento (`birth_date`) permanece editable localmente porque la vista no la provee.",
          "Tarea programada `patients:sync-directory` actualiza estatus y sede diariamente a las 02:00.",
        ],
        technicalRefs: ["POST /v1/patients/from-directory", "locked_fields"],
      },
      {
        id: "p-comision",
        label: "Comisión de Servicio",
        sublabel: "Atención temporal en otra sede",
        kind: "process",
        accent: "amber",
        x: 545,
        y: 325,
        width: 195,
        height: 78,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Recepción"],
        description:
          "Si el empleado pertenece a otra sede (ej. Zulia en Caracas), la sede destino registra una comisión de servicio temporal.",
        rules: [
          "Importa el expediente manteniendo su sede de origen.",
          "Habilita visibilidad temporal en la sede destino hasta que se finalice la comisión.",
        ],
        technicalRefs: ["POST /v1/service-commissions", "ServiceCommissionController"],
      },
      {
        id: "p-familia",
        label: "Grupo Familiar",
        sublabel: "Beneficiarios directos",
        kind: "end",
        accent: "cyan",
        x: 800,
        y: 215,
        width: 185,
        height: 78,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área", "Analista"],
        description:
          "Registro y mantenimiento de cónyuge, hijos, padre y madre asociados al expediente del trabajador.",
        rules: [
          "El Analista tiene permiso exclusivo sobre este bloque (no edita datos clínicos).",
          "Los beneficiarios pueden recibir citas en especialidades habilitadas.",
        ],
        technicalRefs: ["PatientBeneficiary", "PatientController@update"],
      },
    ],
    edges: [
      { id: "p1", from: "p-lookup", to: "p-sede", label: "Existe en nómina", fromSide: "right", toSide: "left" },
      { id: "p2", from: "p-sede", to: "p-abrir", label: "Sí (mismo grupo)", fromSide: "top", toSide: "left" },
      { id: "p3", from: "p-sede", to: "p-comision", label: "Otra sede", fromSide: "bottom", toSide: "left" },
      { id: "p4", from: "p-abrir", to: "p-familia", label: "Activo", fromSide: "right", toSide: "top" },
      { id: "p5", from: "p-comision", to: "p-familia", label: "Habilitado", fromSide: "right", toSide: "bottom" },
    ],
  },
  {
    id: "citas",
    title: "Flujo de Citas, Referencias y Consulta Médica",
    shortTitle: "Citas y Consulta",
    summary:
      "Diferencia entre atención por orden de llegada (Medicina General) y citas programadas con referencia, más la máquina de estados hasta el Informe Médico PDF.",
    width: 1020,
    height: 540,
    nodes: [
      {
        id: "c-tipo",
        label: "¿Tipo de Atención?",
        sublabel: "Orden de llegada vs Cita",
        kind: "decision",
        accent: "purple",
        x: 35,
        y: 215,
        width: 185,
        height: 78,
        roles: ["SuperAdmin", "Recepción", "Médico", "Empleado"],
        description:
          "Según la especialidad solicitada: Medicina General opera por orden de llegada (sin cita previa); las especialidades requieren cita programada.",
        rules: [
          "Si la especialidad tiene `requires_referral = true`, exige una referencia médica pendiente o visita previa completada.",
          "Staff puede registrar citas de cortesía para invitados externos.",
        ],
        technicalRefs: ["Specialty.requires_appointment", "Specialty.requires_referral"],
        routeHref: "/citas",
        routeLabel: "Ir a Citas",
      },
      {
        id: "c-walkin",
        label: "Orden de Llegada",
        sublabel: "Medicina General (Walk-in)",
        kind: "process",
        accent: "cyan",
        x: 270,
        y: 80,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Recepción", "Admin de Sede"],
        description:
          "Recepción registra la llegada del trabajador o beneficiario directamente en consulta de Medicina General sin reserva previa.",
        rules: [
          "Crea la cita ya lista para atención del médico de turno.",
        ],
        technicalRefs: ["POST /v1/patients/{id}/walk-in-attendance"],
      },
      {
        id: "c-pendiente",
        label: "Cita Pendiente",
        sublabel: "Slot reservado (pending)",
        kind: "process",
        accent: "amber",
        x: 270,
        y: 215,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Recepción", "Empleado"],
        description:
          "El empleado o recepción agenda en un bloque disponible del médico. Si viene de referencia, la referencia pasa a `scheduled`.",
        rules: [
          "Valida disponibilidad de horario, ausencia de permisos (`DoctorTimeOff`) y no solapamiento.",
          "Puede pasar a `Confirmada` o `Cancelada` (con motivo obligatorio).",
        ],
        technicalRefs: ["AppointmentService@book", "AppointmentStatus::Pending"],
      },
      {
        id: "c-confirmada",
        label: "Confirmada",
        sublabel: "Paciente validado (confirmed)",
        kind: "process",
        accent: "blue",
        x: 270,
        y: 360,
        width: 195,
        height: 76,
        roles: ["SuperAdmin", "Recepción"],
        description:
          "Recepción confirma la asistencia del paciente en sala para habilitar su ingreso a consultorio.",
        rules: [
          "Puede pasar a `En Atención`, `Cancelada` o `No Asistió` (`no_show`).",
        ],
        technicalRefs: ["POST /v1/appointments/{id}/status"],
      },
      {
        id: "c-atencion",
        label: "En Atención",
        sublabel: "Consulta médica (in_progress)",
        kind: "process",
        accent: "indigo",
        x: 530,
        y: 215,
        width: 195,
        height: 78,
        roles: ["Médico"],
        description:
          "El médico inicia la consulta, evalúa al paciente y registra notas clínicas, diagnóstico, tratamiento/indicaciones.",
        rules: [
          "Solo el médico asignado a la cita puede ejecutar la atención.",
        ],
        technicalRefs: ["AppointmentStatus::InProgress"],
      },
      {
        id: "c-completada",
        label: "Completada",
        sublabel: "Cierre e Informe PDF",
        kind: "end",
        accent: "emerald",
        x: 790,
        y: 120,
        width: 190,
        height: 78,
        roles: ["Médico", "Recepción", "Empleado", "SuperAdmin"],
        description:
          "Al completar la cita se habilita la descarga del Informe Médico en PDF, la carga de exámenes y la emisión de reposos.",
        rules: [
          "Estado final inmutable (`isFinal = true`).",
        ],
        technicalRefs: ["GET /v1/appointments/{id}/medical-report"],
      },
      {
        id: "c-referencia",
        label: "Referencia / Exámenes",
        sublabel: "Derivación a especialista",
        kind: "end",
        accent: "rose",
        x: 790,
        y: 310,
        width: 190,
        height: 78,
        roles: ["Médico", "Recepción", "Empleado"],
        description:
          "El médico general puede emitir referencias hacia especialidades (`pending`) y cargar archivos de exámenes médicos asociados.",
        rules: [
          "Solo Medicina General emite referencias; especialistas no.",
          "La referencia habilita a Recepción o al Empleado a agendar en la especialidad destino.",
        ],
        technicalRefs: ["MedicalReferralController", "MedicalExamController"],
      },
    ],
    edges: [
      { id: "c1", from: "c-tipo", to: "c-walkin", label: "Orden de llegada", fromSide: "top", toSide: "left" },
      { id: "c2", from: "c-tipo", to: "c-pendiente", label: "Con cita", fromSide: "right", toSide: "left" },
      { id: "c3", from: "c-pendiente", to: "c-confirmada", label: "Confirmar", fromSide: "bottom", toSide: "top" },
      { id: "c4", from: "c-walkin", to: "c-atencion", label: "Pasa a consulta", fromSide: "right", toSide: "top" },
      { id: "c5", from: "c-confirmada", to: "c-atencion", label: "Llamar", fromSide: "right", toSide: "bottom" },
      { id: "c6", from: "c-atencion", to: "c-completada", label: "Finalizar", fromSide: "right", toSide: "left" },
      { id: "c7", from: "c-atencion", to: "c-referencia", label: "Derivar / Adjuntar", fromSide: "right", toSide: "left" },
    ],
  },
  {
    id: "reposos-reportes",
    title: "Reposos Médicos, Reportes y Seguridad",
    shortTitle: "Reposos y Reportes",
    summary:
      "Ciclo de carga y aprobación de reposos médicos, generación de reportes gerenciales y controles de auditoría y acceso de emergencia.",
    width: 1020,
    height: 540,
    nodes: [
      {
        id: "r-origen",
        label: "Origen del Reposo",
        sublabel: "Cita completada o escaneado",
        kind: "start",
        accent: "blue",
        x: 40,
        y: 120,
        width: 205,
        height: 78,
        roles: ["Médico", "Recepción", "Supervisor de Área", "SuperAdmin"],
        description:
          "Un reposo puede generarse desde una cita completada (por el médico o recepción) o cargarse manualmente como documento escaneado.",
        rules: [
          "Si es reposo manuscrito externo/escaneado, el archivo adjunto es obligatorio.",
          "Tipos válidos: ocupacional, accidente, enfermedad, maternidad.",
        ],
        technicalRefs: ["POST /v1/medical-leaves", "StoreMedicalLeaveRequest"],
        routeHref: "/reposos",
        routeLabel: "Ir a Reposos",
      },
      {
        id: "r-pendiente",
        label: "Estado Pendiente",
        sublabel: "En espera de revisión",
        kind: "process",
        accent: "amber",
        x: 315,
        y: 120,
        width: 195,
        height: 78,
        roles: ["Supervisor de Área", "SuperAdmin"],
        description:
          "Todos los reposos ingresan con estado `pending` y el archivo adjunto queda disponible para inspección segura.",
        rules: [
          "Solo el Supervisor de Área tiene autorización para aprobar o rechazar.",
        ],
        technicalRefs: ["MedicalLeaveStatus::Pending", "MedicalLeavePolicy"],
      },
      {
        id: "r-decision",
        label: "Revisión Supervisor",
        sublabel: "Aprobado o Rechazado",
        kind: "decision",
        accent: "emerald",
        x: 580,
        y: 120,
        width: 195,
        height: 78,
        roles: ["Supervisor de Área", "SuperAdmin"],
        description:
          "El Supervisor de Área evalúa el soporte y registra la decisión (`approved` / `rejected`) con observaciones.",
        rules: [
          "Los reposos aprobados son visibles para el empleado en `/portal/reposos`.",
        ],
        technicalRefs: ["POST /v1/medical-leaves/{id}/review"],
      },
      {
        id: "r-reportes",
        label: "Analítica y Exportación",
        sublabel: "Resumen mensual, XLSX, CSV, PDF",
        kind: "process",
        accent: "purple",
        x: 220,
        y: 345,
        width: 230,
        height: 80,
        roles: ["SuperAdmin", "Admin de Sede", "Supervisor de Área"],
        description:
          "Consolida citas por estado, especialidad, médico, atenciones de otras sedes y reposos por área/especialidad/mes.",
        rules: [
          "Exporta reportes listos en formato Excel (.xlsx), CSV y PDF institucional.",
        ],
        technicalRefs: ["GET /v1/reports/summary", "GET /v1/reports/export"],
        routeHref: "/reportes",
        routeLabel: "Ir a Reportes",
      },
      {
        id: "r-auditoria",
        label: "Auditoría y Break-Glass",
        sublabel: "AuditLog + EmergencyAccess",
        kind: "end",
        accent: "rose",
        x: 560,
        y: 345,
        width: 230,
        height: 80,
        roles: ["SuperAdmin", "Seguridad Lógica", "Desarrollador"],
        description:
          "Cada acción de creación, modificación, consulta al directorio o descarga de archivos clínicos queda trazada en `audit_logs`.",
        rules: [
          "El rol Desarrollador nunca escribe datos clínicos y solo lee con `EmergencyAccess` activo y justificado.",
        ],
        technicalRefs: ["AuditLog", "EmergencyAccessController", "emergency.audit"],
      },
    ],
    edges: [
      { id: "r1", from: "r-origen", to: "r-pendiente", label: "Registrar", fromSide: "right", toSide: "left" },
      { id: "r2", from: "r-pendiente", to: "r-decision", label: "Revisar", fromSide: "right", toSide: "left" },
      { id: "r3", from: "r-decision", to: "r-reportes", label: "Aprobados / Totales", fromSide: "bottom", toSide: "top" },
      { id: "r4", from: "r-decision", to: "r-auditoria", label: "Traza de revisión", fromSide: "bottom", toSide: "top" },
      { id: "r5", from: "r-reportes", to: "r-auditoria", label: "Descargas auditadas", fromSide: "right", toSide: "left", dashed: true },
    ],
  },
];
