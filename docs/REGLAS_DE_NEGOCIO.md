# Reglas de Negocio — SERVICIO MEDICO MERCAL.

**Fecha de consolidación:** 2026-12-09  
**Referencia del plan técnico:** [PLAN_CAMBIOS_REUNION.md](./PLAN_CAMBIOS_REUNION.md)

Este documento reúne las **reglas funcionales y de autorización vigentes** acordadas con el personal de Salud para orientar el desarrollo y validación del sistema.

---

## 1. Roles del Sistema y Matriz de Alcance

> **Nota:** El rol **Enfermería / Enfermera (`nurse`)** queda **eliminado** del sistema.

| Rol                         | Identificador      | Módulos visibles                                                                   | Qué puede hacer                                                                                                                                                                                                                                         | Restricciones explícitas                                                                                                                               |
| --------------------------- | ------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **SuperAdmin**              | `super_admin`      | Dashboard, Citas, Pacientes, Médicos, Reportes, Reposos, Catálogos/Auditoría       | Gestión operativa nacional, catálogos y estadísticas                                                                                                                                                                                                    | **No administra ni ve Usuarios, Roles ni Permisos** (exclusivo de Seguridad Lógica). **No aprueba reposos.**                                           |
| **Administrador (Sede)**    | `admin`            | Dashboard, Citas, Pacientes, Médicos, Reportes, Reposos (ver)                      | Gestión administrativa de su sede / grupo territorial                                                                                                                                                                                                   | **No administra ni ve Usuarios, Roles ni Permisos.** **No aprueba reposos.**                                                                           |
| **Supervisor de Área**      | `area_supervisor`  | Igual que Administrador (módulos operativos/reportes de su sede)                   | Ver y gestionar operaciones de su sede/grupo territorial; **único rol autorizado para aprobar reposos**                                                                                                                                                 | **No puede eliminar ningún registro.** **No administra ni ve Usuarios, Roles ni Permisos.**                                                            |
| **Recepción**               | `receptionist`     | **Únicamente Citas Médicas** (`/citas`)                                            | Confirmar, atender/pasar, reprogramar, cancelar citas (antes de En Atención), agendar citas derivadas de referencias médicas y registrar citas de cortesía                                                                                              | **Solamente maneja citas.** No accede a Pacientes, Médicos, Reportes, Reposos, Usuarios ni Dashboard.                                                  |
| **Médico**                  | `doctor`           | Citas propias, Pacientes tratados/de atención, Reposos de su especialidad          | Atender y completar consultas; registrar asistencias por orden de llegada (**Medicina General** y **Pediatría**); cargar **información médica** de la ficha del paciente; emitir **referencias** (solo Medicina General); emitir **Informe Médico PDF** | No accede a Dashboard, Reportes, Médicos, Usuarios ni Reposos globales. No aprueba reposos.                                                            |
| **Analista**                | `analyst`          | **Únicamente Pacientes** (`/pacientes`, `/pacientes/[id]`)                         | Consultar la ficha de los pacientes y **editar únicamente el grupo familiar (`beneficiaries`) del empleado**                                                                                                                                            | No ve Dashboard, Citas, Médicos, Reportes, Reposos ni Usuarios. No carga ni edita información clínica médica.                                          |
| **Seguridad Lógica (OTIC)** | `logical_security` | **Únicamente Gestión de Usuarios, Roles y Permisos** (`/usuarios`) y Auditoría IAM | **Único rol autorizado para ver y administrar Roles, Usuarios y Permisos** en todas las sedes, políticas de contraseña y bitácora IAM                                                                                                                   | **Ningún otro rol puede ver ni administrar Usuarios, Roles y Permisos.** Sin acceso a datos clínicos.                                                  |
| **Empleado (Portal)**       | `employee`         | Portal del Empleado (`/portal/*`)                                                  | Solicitar citas en especialidades que requieren cita (para sí o beneficiario precargado), descargar sus Informes Médicos, ver su expediente y cargar reposos externos escaneados                                                                        | No agenda Medicina General ni Pediatría (atención directa por orden de llegada). No agenda especialidades restringidas por primera vez sin referencia. |

---

## 2. Modalidades de Atención y Reglas de Citas

### 2.1 Especialidades por orden de llegada (SIN cita previa)

- **Aplica únicamente a:** **Medicina General** y **Pediatría**.
- **Regla:** Los empleados (y sus beneficiarios, en Pediatría/Medicina General) **no solicitan ni programan cita previa** para estas especialidades; acuden presencialmente por orden de llegada.
- **Bloqueo en agendas previas:** El Portal del Empleado y la creación estándar de citas impiden seleccionar Medicina General o Pediatría como cita programada anticipada.
- **Contabilización y registro médico:** Cuando el paciente está en consulta, el **Médico** dentro de la ficha del paciente (`/pacientes/[id]`) registra la atención mediante un botón directo (ej. **"Asistió a Medicina General"** / **"Asistió a Pediatría"**), guardando fecha, médico, especialidad y destinatario (titular o beneficiario).
  - Este registro contabiliza estadísticamente la atención en reportes, permite al médico de **Medicina General** emitir referencias hacia otras especialidades y genera la base clínica para emitir el **Informe Médico PDF**.

### 2.2 Especialidades que requieren cita previa (Resto de especialidades)

- **Aplica a:** Todas las especialidades distintas de Medicina General y Pediatría (Cardiología, Traumatología, Ginecología, Odontología, Nutrición, Laboratorio, Imagenología, etc.).
- **Vías obligatorias para poder solicitar cita (para el titular o cada beneficiario por separado):**
  1. Contar con una **referencia médica vigente** emitida previamente desde **Medicina General**, **O**
  2. Haber tenido y **completado al menos una consulta previa en esa misma especialidad**.
- **Regla de no transferencia:** Una referencia o consulta previa del titular no habilita al beneficiario (ni viceversa).

### 2.3 Edición de citas y cortesía

- Solo pueden editarse/reprogramarse citas en estado **Pendiente** o **Confirmada**. Desde **En Atención** en adelante (`EN_ATENCION`, `COMPLETADA`, `CANCELADA`) queda prohibida toda edición.
- **Citas de cortesía:** Permiten atender invitados/familiares no directos autorizados por un empleado, gestionadas por el personal autorizado (Recepción / Supervisor de Área / Admin) sin requerir referencia previa.

---

## 3. Ficha Médica del Paciente y Grupo Familiar

- **Grupo familiar (Beneficiarios):**
  - Integrado por padres, cónyuge e hijos (sin límite de cantidad).
  - **Restricción de edad de 25 años en hijos:** Es **opcional**, controlada mediante un checkbox o switch **apagado de forma predeterminada**.
  - **Quién edita el grupo familiar:** El **Analista** (exclusivamente esta sección dentro de pacientes), además de Administrador / Supervisor de Área (con alcance territorial).
- **Información médica de la ficha del paciente** (grupo sanguíneo, alergias, contacto de emergencia, exámenes médicos y notas clínicas):
  - **Quién la carga:** El **Médico** (al atender/consultar la ficha), además de administración/supervisión según corresponda. El **Analista** no edita esta sección.

---

## 4. Documentos Emitidos y Gestión de Reposos

- **Documentos emitidos por el sistema:**
  - El sistema emite únicamente el **Informe Médico PDF** de la consulta atendida/completada.
  - **NO emite récipes** (`Rx`) descargables ni **emite constancias/formatos de reposo PDF**.
- **Reposos médicos (solo carga digitalizada):**
  - **Reposos externos:** Cargados por el empleado desde el Portal (adjunto PDF/imagen obligatorio y nombre del médico tratante externo); quedan en estado `PENDIENTE`.
  - **Reposos internos:** El médico entrega el reposo manuscrito en físico; una vez digitalizado (escaneo o foto) se registra en el sistema con el archivo adjunto obligatorio.
  - **Aprobación de reposos:** El **Supervisor de Área** es el **único rol autorizado** en todo el sistema para aprobar reposos. Ningún otro rol (Admin, SuperAdmin, Médico o Recepción) puede aprobar reposos.

---

## 5. Territorialidad y Comisiones de Servicio

- **Grupo Caracas (`location_group = 'caracas'`):** **Sede Central**, **Capital**, **Sede Mercal Miranda** y **Vargas** operan de forma compartida. El resto de sedes estatales permanecen aisladas territorialmente.
- **Comisiones de servicio:** Si un empleado de otra sede es atendido temporalmente en otra sede, la comisión temporal permite su registro/atención manteniendo trazabilidad en la sede de origen.

---

## 6. Decisiones Operativas Confirmadas (2026-12-11)

1. **Carga, aprobación y rechazo de reposos:** El **Supervisor de Área** es el único rol autorizado para cargar los reposos internos post-consulta, aprobar y rechazar reposos (tanto internos como externos cargados por el Empleado desde su portal).
2. **Atención por orden de llegada:** El **Médico** de **Medicina General** o **Pediatría** dispone de buscador por cédula en Pacientes para localizar trabajadores/familiares de su sede, marcar la asistencia (`"Asistió a Medicina General"` / `"Asistió a Pediatría"`) y emitir referencias desde esa consulta.
3. **Switch de 25 años:** Implementado como checkbox opcional (`"Limitar edad de hijos beneficiarios a máximo 25 años"`) apagado de forma predeterminada en el formulario de beneficiarios.
4. **Pendiente institucional:** Confirmar únicamente el nombre oficial definitivo que sustituirá a `"Coordinación de Salud Laboral"` en los encabezados PDF.
5. **Exclusividad de Usuarios/Roles/Permisos (2026-12-11):** Solo **Seguridad Lógica** puede ver y administrar usuarios, roles y permisos en el sistema; ningún otro rol (`SuperAdmin`, `Admin`, `Supervisor de Área`, etc.) tiene visibilidad sobre `/usuarios` ni `/api/v1/users`.
6. **Reportes por Mes/Año y Analítica de Reposos (2026-12-11):** El módulo de Reportes permite filtrar estadísticas y exportaciones (Excel/PDF) por **Mes y Año** e incluye métricas y gráficas de reposos **por Área**, **por Especialidad** y **por Mes**.
