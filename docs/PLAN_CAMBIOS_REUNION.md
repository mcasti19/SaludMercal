# Plan de Implementación — Cambios Acordados en Reunión

**Fecha de evaluación inicial:** 2026-12-04  
**Última actualización:** 2026-12-11 (implementación completa de requerimientos `17`–`26` y reglas de negocio en [REGLAS_DE_NEGOCIO.md](./REGLAS_DE_NEGOCIO.md))  
**Rama evaluada:** `developer`

---

## Resumen Ejecutivo

Estado actual de los **26 requerimientos** acordados con el cliente y personal de Salud frente al código del repositorio (consolidado funcional en [REGLAS_DE_NEGOCIO.md](./REGLAS_DE_NEGOCIO.md)):

- ✅ **Listos:** 24 puntos (`1`, `2`, `3`, `4`, `5`, `7`, `8`, `9`, `11`, `12`, `13`, `14`, `15`, `16`, `17`, `18`, `19`, `20`, `21`, `22`, `23`, `24`, `25`, `26`)
- ❌ **Faltantes / Pendientes de definición:** 2 puntos (`6` — diferido por solicitud del cliente; `10` — bloqueado a la espera del nombre oficial)

---

## Tabla de Seguimiento

| #   | Requerimiento                                                                                                               | Estado       | Pendiente principal                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 1   | Texto `"FAMILIA MERCAL"` en el login                                                                                        | ✅ Listo     | Pendiente solo incluir en el próximo commit                                                                                  |
| 2   | Familiares beneficiarios (padres, cónyuge, hijos sin límite, máx. 25 años)                                                  | ✅ Listo     | Validación de fecha y edad máxima de 25 años agregada en backend y frontend                                                  |
| 3   | Sección de exámenes médicos en la ficha                                                                                     | ✅ Listo     | Completado                                                                                                                   |
| 4   | Referencias desde Medicina General a otras especialidades                                                                   | ✅ Listo     | Emisión desde Medicina General, bandeja de notas en Recepción y agenda en especialidad referida                              |
| 5   | Restringir citas por especialidad (referencia o no ser 1era evaluación)                                                     | ✅ Listo     | Validación por `requires_referral`, referencia de Medicina General o cita completada previa (incl. beneficiarios)            |
| 6   | Evaluación de viabilidad técnica para notificaciones                                                                        | ❌ Falta     | Definir canal (in-app / SMTP / otro) e implementar                                                                           |
| 7   | Sede Central compartida con Capital, Miranda y Vargas                                                                       | ✅ Listo     | Miranda agregada a `location_group = 'caracas'` y verificada en pruebas                                                      |
| 8   | El empleado siempre solicita la cita (para sí mismo o beneficiario precargado)                                              | ✅ Listo     | `StoreAppointmentRequest` exige `referral_id` al staff salvo cortesía; UI de staff solo ofrece cortesía o agendar referencia |
| 9   | Permitir citas y atenciones de cortesía (familiares no directos)                                                            | ✅ Listo     | Campos `is_courtesy` + datos del invitado, validación solo staff y modal de cortesía                                         |
| 10  | Modificar nombres de "Coordinación de Salud Laboral"                                                                        | ❌ Bloqueado | Falta nombre oficial del cliente (ver ubicaciones exactas abajo)                                                             |
| 11  | Logo de Mercal actualizado en toda la página y reposos                                                                      | ✅ Listo     | Integrado `LogoOficial.png` vía `<MercalLogo />` en web y partial `_logo.blade.php` en PDFs                                  |
| 12  | Nombre de la página: `"SERVICIO MEDICO MERCAL."`                                                                            | ✅ Listo     | Actualizado en títulos, layouts, sidebars, headers, login y pie de reporte                                                   |
| 13  | Color de la página más pastel o blanco                                                                                      | ✅ Listo     | Sidebar, login, modales (contenedores blancos y backdrops suaves `slate-900/30`)                                             |
| 14  | Reposos no descargables; carga manual del escaneo por analista/supervisor                                                   | ✅ Listo     | Constancia PDF retirada; adjunto obligatorio y modal `CargarReposoModal` en panel admin                                      |
| 15  | Estadísticas descargables en documento Excel (`.xlsx`)                                                                      | ✅ Listo     | Exportación nativa `.xlsx` multi-hoja implementada con `XlsxReportWriter`                                                    |
| 16  | Usar el logo original sin modificar + nombre del punto 12                                                                   | ✅ Listo     | Aplicado `LogoOficial.png` original + `"SERVICIO MEDICO MERCAL."`                                                            |
| 17  | Nuevo rol `"Analista"` (solo Pacientes y solo edita grupo familiar del Empleado) _(2026-12-09)_                             | ✅ Listo     | Rol `analyst` / `ANALISTA` restringido a `/pacientes` y edición exclusiva de `beneficiaries`                                 |
| 18  | Nuevo rol `"Supervisor de Área"` único aprobador de reposos y sin permisos de eliminación _(2026-12-09)_                    | ✅ Listo     | Rol `area_supervisor`, `delete` bloqueado en todas las políticas y único rol para cargar/aprobar/rechazar reposos            |
| 19  | Rol `"Médico"` debe poder cargar información médica del paciente _(2026-12-09)_                                             | ✅ Listo     | Edición de ficha clínica habilitada al Médico en `PatientPolicy` / `PatientController` y `PacienteDetalleContent`            |
| 20  | Eliminar el rol `"Enfermera"` / `"Enfermería"` _(2026-12-09)_                                                               | ✅ Listo     | `UserRole::Nurse` / `ENFERMERIA` eliminado en backend, seeders, políticas, frontend y tests                                  |
| 21  | Limitación de 25 años en hijos beneficiarios opcional (switch apagado por defecto) _(2026-12-09)_                           | ✅ Listo     | `enforce_child_age_limit` opcional (apagado por defecto) en `PatientRequest` y `NuevoPacienteModal`                          |
| 22  | Emitir únicamente Informe Médico (sin récipe ni emisión de reposos) _(2026-12-09)_                                          | ✅ Listo     | Plantilla `medical_report.blade.php`, ruta `medical-report` y botones actualizados a `"Informe Médico (PDF)"`                |
| 23  | Delimitar el rol `"Recepción"` exclusivamente al módulo de Citas _(2026-12-09)_                                             | ✅ Listo     | `Receptionist` bloqueado en Pacientes/Exámenes/Reposos/Reportes; frontend limitado a `/citas`                                |
| 24  | Atención sin cita previa (orden de llegada) para Medicina General y Pediatría + botón de asistencia en ficha _(2026-12-09)_ | ✅ Listo     | `requires_appointment=false`, bloqueo de cita previa, buscador por cédula y botón `"Asistió a <Especialidad>"`               |
| 25  | Solo Seguridad Lógica puede ver y administrar Roles, Usuarios y Permisos _(2026-12-11)_                                     | ✅ Listo     | `UserPolicy` y `UserRole::canManageUsers` limitados a `LogicalSecurity`; sidebar y rutas restringidas                        |
| 26  | Reportes con filtro por Mes/Año + métricas y gráficas de reposos por Área, Especialidad y Mes _(2026-12-11)_                | ✅ Listo     | `ReportController` (`year`/`month`, `by_area`, `by_specialty`, `by_month`), `RepososAnalyticsSection` y `ReportesContent`    |

---

## Detalle Técnico por Requerimiento

### 1. Texto `"FAMILIA MERCAL"` en el login

- **Estado:** ✅ **Listo**.
- **Archivo:** `frontend/src/app/(auth)/login/page.tsx`.

### 2. Sección de familiares beneficiarios (padres, cónyuge, hijos sin límite, máx. 25 años)

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Tabla `patient_beneficiaries` (`backend/database/migrations/2026_10_12_100100_create_patients_and_doctors_tables.php`), modelo `PatientBeneficiary.php`, persistencia en `PatientController.php` y sección en `NuevoPacienteModal.tsx` / `PacienteDetalleContent.tsx`.
  - Validación en `backend/app/Http/Requests/PatientRequest.php` y `frontend/src/modules/pacientes/NuevoPacienteModal.tsx`: exige fecha de nacimiento no futura y edad **máxima de 25 años** cuando el parentesco es `hijo` o `hija`.
  - Probado en `backend/tests/Feature/Api/DocumentsTest.php` (`test_child_beneficiary_requires_birth_date_and_max_age_25`).

### 3. Sección en la ficha del paciente para carga de exámenes médicos

- **Estado:** ✅ **Listo**.
- **Implementado:** `MedicalExamController.php`, `MedicalExamPolicy.php`, `MedicalExamStorage.php`, `ExamenesTab.tsx`, `NuevoExamenModal.tsx`, `ExamenViewerModal.tsx` y `MedicalExamTest.php`.

### 4. Referencias desde Medicina General hacia otras especialidades

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Tabla `medical_referrals` en `backend/database/migrations/2026_10_12_100200_create_appointments_tables.php`, enum `MedicalReferralStatus.php`, modelo `MedicalReferral.php`, política `MedicalReferralPolicy.php` (solo Medicina General/Admin emiten, nunca hacia Medicina General), `StoreMedicalReferralRequest.php`, `MedicalReferralController.php`, `MedicalReferralResource.php` y seeder `MedicalReferralSeeder.php`.
  - Enlace atómico en `AppointmentService::book` con `referral_id`: agenda al médico que atiende la especialidad referida (incluso multi-especialidad) y marca la referencia como `scheduled`.
  - Frontend: `referencias.store.ts`, `NuevaReferenciaModal.tsx`, bandeja `"Referencias de Medicina General por Agendar"` con la nota clínica y botón `"Agendar en <Especialidad>"` en `CitasContent.tsx` y `PacienteDetalleContent.tsx`, además de botón `"Referir"` en citas de Medicina General y `EditarCitaModal.tsx`.
  - Probado en `MedicalReferralTest.php` y `referencias.test.ts`.

### 5. Restricción para solicitar citas en ciertas especialidades

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Campo `requires_referral` en `specialties` (`backend/database/migrations/2026_10_12_100000_create_catalog_tables.php`, `Specialty.php`, `SpecialtyRequest.php`, `CatalogSeeder.php`: `false` únicamente para `Medicina General` y `true` para las demás especialidades).
  - En `AppointmentService::book` y `StoreAppointmentRequest.php`: se acepta `specialty_id` explícito (compatible con médicos multi-especialidad) y se exige que para especialidades con `requires_referral = true`, el titular o beneficiario exacto posea una referencia `pending` desde Medicina General (que pasa automáticamente a `scheduled` al agendar) o al menos una cita previa `completed` en esa misma especialidad.
  - En `MedicalReferralPolicy` / `MedicalReferral::scopeVisibleTo`: los empleados pueden consultar sus propias referencias pendientes para el flujo de portal.
  - Frontend: `SolicitarCitaModal.tsx`, `NuevaCitaModal.tsx`, `citas.store.ts`, `medicos.store.ts` y `api.ts` envían `specialty_id` / `referral_id` y muestran claramente si la especialidad está habilitada por referencia activa, por consulta previa completada o bloqueada por requerir evaluación en Medicina General.
  - Probado en `MedicalReferralTest.php` (`test_non_general_specialty_requires_referral_or_prior_completed_visit_and_isolates_beneficiaries`).

### 6. Evaluación de viabilidad técnica para notificaciones

- **Estado:** ❌ **Falta**.
- **Diagnóstico actual:** Los botones de campana (`Bell`) en `Header.tsx` y `PortalHeader.tsx` son solo visuales y `MAIL_MAILER=log` en `backend/config/mail.php`.
- **Viabilidad por canal:**
  - **Notificaciones internas en la app (campana web):** _Viabilidad alta / inmediata_ (tabla `notifications` estándar de Laravel + endpoint + polling en frontend).
  - **Correo electrónico:** _Viabilidad media-alta_ (requiere credenciales SMTP institucionales y worker `queue:work` + cron `schedule:run`).
  - **SMS / WhatsApp:** _Viabilidad baja sin inversión externa_ (requiere pasarela paga o API oficial).
- **Por hacer:**
  - [ ] Confirmar canales aprobados e implementar eventos y alertas de citas.

### 7. Administración de Sede Central compartida con Capital, Miranda y Vargas

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Asignado `'location_group' => 'caracas'` a **Sede Mercal Miranda (`MED-MIR`)** en `backend/database/seeders/CatalogSeeder.php` junto con **Sede Central**, **Capital** y **Vargas**.
  - Base de datos re-sembrada con `migrate:fresh --seed` y validado en `backend/tests/Feature/Api/LocationGroupTest.php`.

### 8. El empleado siempre debe solicitar la cita (para sí mismo o familiar precargado)

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - `SolicitarCitaModal.tsx` permite solicitar para titular o beneficiario precargado (filtra por todas las especialidades del médico).
  - `StoreAppointmentRequest.php`: el personal (no empleado) solo puede crear citas con `referral_id` (agendar una referencia de Medicina General) o como cortesía (`is_courtesy`); el resto devuelve 422 con mensaje explicativo. Un empleado no puede marcar `is_courtesy`.
  - `NuevaCitaModal.tsx` (staff) ahora es "Agendar Referencia Médica" cuando hay `referralId` o "Nueva Cita de Cortesía" en otro caso; botones renombrados en `CitasContent.tsx` y `PacienteDetalleContent.tsx`.
  - Pruebas: `AppointmentTest` (`test_courtesy_requires_guest_data_and_staff_cannot_book_regular_without_referral`).

### 9. Permitir citas y atenciones de cortesía (familiares no directos)

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Columnas `is_courtesy`, `courtesy_guest_name`, `courtesy_guest_national_id`, `courtesy_relationship`, `courtesy_notes` añadidas directamente en la migración original `create_appointments_tables` (sin migración incremental; requiere `migrate:fresh --seed`, ya ejecutado).
  - `Appointment`, `AppointmentResource`, `AppointmentService::book` (la cortesía omite la regla de referencia/primera vez y no admite beneficiario), `StoreAppointmentRequest`.
  - Frontend: tipo `CitaCortesia`, `citas.store.ts`, `api.ts` y formulario de invitado en `NuevaCitaModal.tsx`.
  - Pruebas: `test_staff_registers_courtesy_appointment_for_non_direct_relative`.
- **Supuesto a confirmar:** el `patient_id` de la cita es el empleado que autoriza la cortesía; el invitado no se crea como paciente.

### 10. Modificar nombres de "Coordinación de Salud Laboral"

- **Estado:** ❌ **Falta**.
- **Por hacer (bloqueado: falta nombre oficial):**
  - [ ] `pdf/appointment_prescription.blade.php:144` (`COORDINACIÓN DE SALUD LABORAL Y MEDICINA PREVENTIVA`) y `:201`.
  - [ ] `pdf/medical_leave_certificate.blade.php:145`, `:161`, `:226` (`COORDINACIÓN DE SALUD LABORAL`, `Servicio Médico y de Salud Laboral`, `AUDITOR(A) DE SALUD LABORAL`).
  - [ ] `pdf/report_summary.blade.php:126` (`GESTIÓN DE SALUD LABORAL`).
  - Sugerencia: centralizar el nombre en `config/mercal.php` para que el cambio sea de una sola línea.

### 11 y 16. Logo oficial de Mercal sin modificar en toda la página y comprobantes

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Componente compartido `frontend/src/components/shared/MercalLogo.tsx` usando `next/image` sobre `frontend/public/LogoOficial.png` (optimización automática por tamaño y formato sin alterar el diseño original).
  - Integrado en `login/page.tsx` (escritorio y móvil), `AppSidebar.tsx`, `PortalSidebar.tsx`, `Header.tsx`, `PortalHeader.tsx`, `portal/page.tsx` y como favicon/ícono en `app/layout.tsx`.
  - Versión optimizada para DomPDF (`backend/public/logo-mercal-pdf.jpg`, 13 KB, 180×180 px sin canal alfa para compatibilidad sin extensión GD) integrada mediante `backend/resources/views/pdf/_logo.blade.php` en `appointment_prescription.blade.php`, `report_summary.blade.php` y `medical_leave_certificate.blade.php`.

### 12. Nombre de la página: `"SERVICIO MEDICO MERCAL."`

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Actualizado en `frontend/src/app/layout.tsx`, `(auth)/layout.tsx`, `(dashboard)/layout.tsx`, `portal/layout.tsx`, `portal/page.tsx`, todas las páginas en `app/(dashboard)/*/page.tsx`, `login/page.tsx`, `AppSidebar.tsx`, `PortalSidebar.tsx`, `Header.tsx`, `PortalHeader.tsx` y el pie del reporte PDF (`report_summary.blade.php`).

### 13. Cambiar el color de la página a tonos más pastel o blanco

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - `frontend/src/app/globals.css`: `--sidebar` en `:root` cambiado a blanco (`#ffffff`) con acento azul pastel (`#f0f9ff`).
  - `frontend/src/components/layout/AppSidebar.tsx`: diseño claro/pastel en modo `light` (`bg-white`, texto `slate-600`, pills activos `bg-sky-50`).
  - `frontend/src/app/(auth)/login/page.tsx`: panel izquierdo degradado azul/celeste pastel suave y panel derecho blanco.
  - `frontend/src/modules/pacientes/NuevoPacienteModal.tsx`: adaptado a modo claro blanco/pastel con soporte `dark:`.
  - Revisión de modales: todos tenían variantes claras; se unificaron los backdrops (`bg-slate-900/30`) y los contenedores de `NuevaCitaModal`/`EditarCitaModal` pasaron a `bg-white`. _Pendiente solo una verificación visual con el cliente._

### 14. Reposos no descargables; carga manual de escaneo por analista o supervisor

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Backend: eliminada la ruta `medical-leaves/{medical_leave}/certificate` (`routes/api.php`) y `MedicalLeaveController::certificate()`. En `StoreMedicalLeaveRequest.php` el archivo adjunto (`attachment`: PDF, JPG, PNG máx. 10 MB) pasa a ser obligatorio (`required`), soportando ambos orígenes:
    1. **Externos (Portal):** el empleado carga su reposo privado con `external_doctor_name` (queda `pending`) para aprobación/rechazo de médicos internos, administración o **Recepción** (`MedicalLeavePolicy::review`, previa autorización verbal médica).
    2. **Post-consulta interna (Recepción):** cuando el staff carga el reposo digitalizado (con `appointment_id` opcional), `MedicalLeaveController::store` lo registra como `approved` con trazabilidad de quién lo cargó y sede de atención.
  - Frontend: retirados los botones de descarga de constancia generada, manteniendo descarga del adjunto original y vista previa PDF/imagen en `AdminRepososContent.tsx`. `CargarReposoModal.tsx` incluye captura con cámara (`Tomar Foto`), subida de archivo/escaneo, filtro rápido de paciente y preselección automática desde la columna **Acciones** de [CitasContent.tsx](file:///home/desarrollo02/Escritorio/Proyectos/saludmercal/frontend/src/modules/citas/CitasContent.tsx) (`Reposo`) y desde [PacienteDetalleContent.tsx](file:///home/desarrollo02/Escritorio/Proyectos/saludmercal/frontend/src/modules/pacientes/PacienteDetalleContent.tsx).
  - Probado en `DocumentsTest.php` (`test_medical_leave_certificate_download_is_disabled`, `test_staff_uploads_scanned_medical_leave_manually_and_attachment_is_required`, `test_receptionist_can_upload_post_consultation_leave_and_review_external_leaves`).

### 15. Estadísticas descargables en documento Excel (`.xlsx`)

- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Creado servicio `backend/app/Services/XlsxReportWriter.php` (generador nativo OpenXML `.xlsx` usando `ZipArchive` sin dependencias externas).
  - Actualizado `ReportController::export` para generar archivo `.xlsx` con 3 hojas (`Resumen Estadístico` con KPIs, distribución por estado, citas por especialidad, citas por médico y reposos por departamento; `Citas Médicas`; y `Reposos Médicos`), compartiendo consulta estadística en `buildReportStats()`.
  - Actualizado `frontend/src/lib/api.ts` y `frontend/src/modules/reportes/ReportesContent.tsx` con el botón `"Exportar Excel (.xlsx)"`.
  - Probado en `DocumentsTest.php` (`test_reports_export_xlsx`).

---

## Nuevos Requerimientos del Personal de Salud (Fecha: 2026-12-09)

### 17. Nuevo rol `"Analista"` _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `UserRole::Analyst`, cuenta `analista` en `UserSeeder.php`, acceso exclusivo a `/pacientes` (`/pacientes/[id]`) en `AppSidebar.tsx` y `DashboardShell.tsx`, y edición restringida únicamente a `beneficiaries` en `PatientController::update` / `NuevoPacienteModal.tsx`. Probado en `RolesAndWalkInTest`.

### 18. Nuevo rol `"Supervisor de Área"` — acceso amplio sin eliminación y único aprobador/cargador de reposos _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `UserRole::AreaSupervisor`, cuenta `supervisor` en `UserSeeder.php`, negación de `delete()` en todas las políticas (`PatientPolicy`, `AppointmentPolicy`, `DoctorPolicy`, `MedicalLeavePolicy`, `MedicalExamPolicy`, `UserPolicy`) y en UI, y exclusividad total en `MedicalLeavePolicy::create` / `review` y `AdminRepososContent.tsx` / `CitasContent.tsx`. Probado en `DocumentsTest` y `RolesAndWalkInTest`.

### 19. Carga de información médica del paciente por el rol `"Médico"` _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `PatientPolicy::update`, `PatientController::update` (solo `blood_type`, `allergies`, `emergency_contact_*`), y edición clínica en `PacienteDetalleContent.tsx` / `NuevoPacienteModal.tsx`. Probado en `RolesAndWalkInTest`.

### 20. Eliminar el rol `"Enfermera"` / `"Enfermería"` (`nurse`) _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `UserRole::Nurse` / `ENFERMERIA` eliminado por completo en backend, seeders, políticas, frontend y tests (`test_nurse_role_is_removed_and_rejected`).

### 21. Hacer opcional la limitación de 25 años en hijos beneficiarios _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `enforce_child_age_limit` (apagado por defecto) en `PatientRequest.php`, `pacientes.store.ts`, `api.ts` y toggle `"Limitar edad de hijos beneficiarios a máximo 25 años (opcional)"` en `NuevoPacienteModal.tsx`. Probado en `DocumentsTest`.

### 22. Emitir únicamente Informe Médico (sin récipe ni emisión de reposos) _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** Nueva plantilla `backend/resources/views/pdf/medical_report.blade.php`, `AppointmentController::medicalReport` (`/medical-report` y alias), y botones actualizados a **"Informe Médico"** en `CitasContent.tsx`, `PacienteDetalleContent.tsx`, `PortalCitasContent.tsx`, `PortalExpedienteContent.tsx` y `api.ts`.

### 23. Delimitar el rol `"Recepción"` exclusivamente al módulo de Citas _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `Receptionist` bloqueado en `PatientPolicy`, `MedicalLeavePolicy`, `MedicalExamPolicy`, `ServiceCommissionPolicy` y `ReportController`; navegación limitada a `/citas` en `AppSidebar.tsx` y `DashboardShell.tsx`. Probado en `RolesAndWalkInTest`.

### 24. Atención por orden de llegada (SIN cita previa) para Medicina General y Pediatría _(Fecha: 2026-12-09)_

- **Estado:** ✅ **Listo**.
- **Implementado:** Columna `requires_appointment` en `specialties` (`false` en `Medicina General` y `Pediatría`) y `visit_mode` en `appointments`; bloqueo de cita previa en `AppointmentService::book` y `SolicitarCitaModal.tsx`; búsqueda por cédula `walk_in_lookup` y endpoint `POST /patients/{patient}/walk-in-attendance` (`AppointmentService::recordWalkIn`) integrados con botones `"Asistió a Medicina General"` / `"Asistió a Pediatría"` en `PacienteDetalleContent.tsx`. Probado en `RolesAndWalkInTest` y `MedicalReferralTest`.

### 25. Exclusividad de Seguridad Lógica sobre Usuarios, Roles y Permisos _(Fecha: 2026-12-11)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `UserRole::canManageUsers()`, `UserRole::hasNationalUserScope()` y `UserPolicy` limitados únicamente a `UserRole::LogicalSecurity` (`SuperAdmin`, `Admin`, `AreaSupervisor` y el resto de roles reciben `403 Forbidden` en `/api/v1/users*`). En frontend (`AppSidebar.tsx`, `DashboardShell.tsx`), el enlace `/usuarios` y el acceso a la ruta quedaron restringidos exclusivamente a `SEGURIDAD_LOGICA`. Probado en `SuperAdminVisibilityTest`, `DeveloperRoleTest`, `LocationGroupTest`, `Phase1HardeningTest` y `ResourcesTest`.

### 26. Filtros por Mes/Año en Reportes y Gráficas de Reposos por Área, Especialidad y Mes _(Fecha: 2026-12-11)_

- **Estado:** ✅ **Listo**.
- **Implementado:** `ReportController` admite filtros `year` y `month` tanto en `/api/v1/reports/summary` como en `/api/v1/reports/export` (`xlsx`, `pdf`, `csv`), agregando `medical_leaves.by_area`, `medical_leaves.by_specialty`, `medical_leaves.by_month`, `approved_days_in_range` y exportación actualizada en `report_summary.blade.php` / Excel. En frontend, `ReportesContent.tsx` y `RepososAnalyticsSection.tsx` incorporan controles de Mes y Año, KPIs de reposos y gráficas interactivas por mes, área y especialidad. Probado en `DocumentsTest`.

---

## Plan de Trabajo Pendiente

### Fase A — Definiciones resueltas y pendientes menores

- [x] Logo oficial (11, 16), Citas de cortesía y exclusividad al empleado (8, 9).
- [x] Supervisor de Área como único cargador/aprobador/rechazador de reposos internos y externos (18).
- [x] Buscador por cédula para atención por orden de llegada en Medicina General y Pediatría (24).
- [x] Switch de 25 años en hijos beneficiarios opcional y apagado por defecto en formulario (21).
- [ ] Nombre oficial que reemplaza a `"Coordinación de Salud Laboral"` (10).

### Fase B — Identidad visual

- [x] Logo en login, sidebars y PDFs (11, 16).
- [ ] Actualizar nombre de Coordinación en PDFs (10).
- [x] Modales blancos/pastel (13).

### Fase C — Flujos clínicos y roles (Actualizada 2026-12-11)

- [x] Referencias (4), restricción por especialidad (5), citas solo por empleado (8), cortesía (9).
- [x] Eliminar rol `Enfermería` (`nurse`) en backend, seeders y frontend (20).
- [x] Delimitar rol `Recepción` únicamente al módulo de Citas (23).
- [x] Implementar rol `Analista` limitado al módulo de Pacientes y edición exclusiva del grupo familiar del Empleado (17).
- [x] Implementar rol `Supervisor de Área` (acceso total sin eliminar + único aprobador/cargador de reposos) (18).
- [x] Habilitar carga de ficha médica del paciente al rol `Médico` (19).
- [x] Implementar atención sin cita previa (orden de llegada) para `Medicina General` y `Pediatría` con botón de registro de asistencia en ficha del paciente (24).
- [x] Volver opcional (switch apagado por defecto) el límite de 25 años en hijos beneficiarios (21).
- [x] Reemplazar emisión de Récipe por emisión exclusiva de Informe Médico PDF (22).

### Fase D — Notificaciones (diferido)

- [ ] Alertas internas en la campana y/o correo SMTP institucional (6).

---

## Hallazgos, bugs y mejoras pendientes (revisión 2026-12-09)

### Bugs / riesgos

- [ ] `NuevaCitaModal.tsx`: si el médico no tiene turnos disponibles (o la API falla) se cae a `HORAS_DISPONIBLES` fijas, mostrando horas que el backend rechazará (409). Debería mostrar "Sin turnos disponibles".
- [ ] `citas.store.ts::addCita`: `doctor_id` usa `isNaN(doctorId) ? 1 : doctorId`; enviaría la cita al médico 1 en vez de fallar.
- [ ] `AppointmentService::reschedule` no revalida la elegibilidad de especialidad ni el horario del médico (solo disponibilidad del slot).
- [ ] Las citas de cortesía no se distinguen en listados (`CitasContent`), `EditarCitaModal`, reportes ni en el Excel; falta badge "Cortesía" y columna/estadística.
- [ ] Cédula del invitado de cortesía sin formato/validación (V-/E-); no hay control de abuso (límite de cortesías por empleado).
- [ ] `composer.lock` aparece modificado sin relación con estos cambios; revisar antes de commitear.
- [ ] Entorno: `pnpm` por corepack falla con `ERR_PNPM_BAD_PM_VERSION` (12.3.4 vs 12.23.0); alinear `packageManager` / `devEngines`.
- [ ] `pnpm run build` requiere red (Google Fonts `Inter`); usar `next/font/local` para builds offline/CI.

### Refactorizaciones

- [ ] `NuevaCitaModal.tsx` (~300 líneas) mezcla formulario, disponibilidad y cortesía: extraer `CortesiaFields` y hook `useDoctorSlots`; usar el esquema zod en vez de estado local para el invitado.
- [ ] `StoreAppointmentRequest` y `AppointmentService::book` concentran muchas reglas (referencia, cortesía, elegibilidad): extraer `CourtesyBookingPolicy`/value object de reserva.
- [ ] Textos institucionales duplicados en PDFs y frontend: centralizar en configuración (también ayuda al punto 10).
- [ ] Clases repetidas de inputs/selects en modales: extraer componentes `Input`/`Select` compartidos.

### Mejoras de diseño

- [ ] Verificar visualmente en modo claro/oscuro todos los modales tras el cambio de backdrop.
- [ ] Mostrar en el detalle de cita los datos del invitado de cortesía y la referencia vinculada.
- [ ] Estados vacíos y mensajes de error con iconografía consistente en bandeja de referencias.

### Pruebas pendientes

- [ ] Test frontend para `NuevaCitaModal` en modo cortesía/referencia.
- [ ] Test de que el empleado recibe 422 al enviar `is_courtesy`.
