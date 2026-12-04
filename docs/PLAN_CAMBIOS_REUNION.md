# Plan de Implementación — Cambios Acordados en Reunión

**Fecha de evaluación inicial:** 2026-12-04  
**Última actualización:** 2026-12-04 (regla de primera vez por especialidad / referencia de Medicina General implementada en backend y portal)  
**Rama evaluada:** `developer`

---

## Resumen Ejecutivo

Estado actual de los **16 requerimientos** del documento de reunión frente al código del repositorio:

- ✅ **Listos:** 11 puntos (`1`, `2`, `3`, `4`, `5`, `7`, `11`, `12`, `14`, `15`, `16`)
- 🟡 **Parcialmente listos (requieren ajustes / definiciones):** 2 puntos (`8`, `13`)
- ❌ **Faltantes:** 3 puntos (`6`, `9`, `10`)

---

## Tabla de Seguimiento

| # | Requerimiento | Estado | Pendiente principal |
|---|---|---|---|
| 1 | Texto `"FAMILIA MERCAL"` en el login | ✅ Listo | Pendiente solo incluir en el próximo commit |
| 2 | Familiares beneficiarios (padres, cónyuge, hijos sin límite, máx. 25 años) | ✅ Listo | Validación de fecha y edad máxima de 25 años agregada en backend y frontend |
| 3 | Sección de exámenes médicos en la ficha | ✅ Listo | Completado |
| 4 | Referencias desde Medicina General a otras especialidades | ✅ Listo | Emisión desde Medicina General, bandeja de notas en Recepción y agenda en especialidad referida |
| 5 | Restringir citas por especialidad (referencia o no ser 1era evaluación) | ✅ Listo | Validación por `requires_referral`, referencia de Medicina General o cita completada previa (incl. beneficiarios) |
| 6 | Evaluación de viabilidad técnica para notificaciones | ❌ Falta | Definir canal (in-app / SMTP / otro) e implementar |
| 7 | Sede Central compartida con Capital, Miranda y Vargas | ✅ Listo | Miranda agregada a `location_group = 'caracas'` y verificada en pruebas |
| 8 | El empleado siempre solicita la cita (para sí mismo o beneficiario precargado) | 🟡 Parcial | Filtro multi-especialidad corregido en portal; falta restringir creación directa por staff (coordinar con punto 9) |
| 9 | Permitir citas y atenciones de cortesía (familiares no directos) | ❌ Falta | Flujo y campos de cortesía en citas |
| 10 | Modificar nombres de "Coordinación de Salud Laboral" | ❌ Falta | Confirmar nombre oficial nuevo y actualizar plantillas PDF |
| 11 | Logo de Mercal actualizado en toda la página y reposos | ✅ Listo | Integrado `LogoOficial.png` vía `<MercalLogo />` en web y partial `_logo.blade.php` en PDFs |
| 12 | Nombre de la página: `"SERVICIO MEDICO MERCAL C.A."` | ✅ Listo | Actualizado en títulos, layouts, sidebars, headers, login y pie de reporte |
| 13 | Color de la página más pastel o blanco | 🟡 Parcial | Sidebar, `globals.css`, login y `NuevoPacienteModal` pasados a blanco/pastel claro; revisar otros modales si hiciera falta |
| 14 | Reposos no descargables; carga manual del escaneo por analista/supervisor | ✅ Listo | Constancia PDF retirada; adjunto obligatorio y modal `CargarReposoModal` en panel admin |
| 15 | Estadísticas descargables en documento Excel (`.xlsx`) | ✅ Listo | Exportación nativa `.xlsx` multi-hoja implementada con `XlsxReportWriter` |
| 16 | Usar el logo original sin modificar + nombre del punto 12 | ✅ Listo | Aplicado `LogoOficial.png` original + `"SERVICIO MEDICO MERCAL C.A."` |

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
  - **Notificaciones internas en la app (campana web):** *Viabilidad alta / inmediata* (tabla `notifications` estándar de Laravel + endpoint + polling en frontend).
  - **Correo electrónico:** *Viabilidad media-alta* (requiere credenciales SMTP institucionales y worker `queue:work` + cron `schedule:run`).
  - **SMS / WhatsApp:** *Viabilidad baja sin inversión externa* (requiere pasarela paga o API oficial).
- **Por hacer:**
  - [ ] Confirmar canales aprobados e implementar eventos y alertas de citas.

### 7. Administración de Sede Central compartida con Capital, Miranda y Vargas
- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Asignado `'location_group' => 'caracas'` a **Sede Mercal Miranda (`MED-MIR`)** en `backend/database/seeders/CatalogSeeder.php` junto con **Sede Central**, **Capital** y **Vargas**.
  - Base de datos re-sembrada con `migrate:fresh --seed` y validado en `backend/tests/Feature/Api/LocationGroupTest.php`.

### 8. El empleado siempre debe solicitar la cita (para sí mismo o familiar precargado)
- **Estado:** 🟡 **Parcial**.
- **Implementado:**
  - `SolicitarCitaModal.tsx` permite solicitar para titular o beneficiario precargado y ahora filtra médicos considerando todas sus especialidades (`especialidadIds`, no solo la principal).
- **Por hacer:**
  - [ ] Definir excepción para citas de cortesía (punto 9) y restringir `AppointmentPolicy::create` (`backend/app/Policies/AppointmentPolicy.php`) + ocultar creación directa en staff (`CitasContent.tsx`, `PacienteDetalleContent.tsx`).

### 9. Permitir citas y atenciones de cortesía (familiares no directos)
- **Estado:** ❌ **Falta**.
- **Por hacer:**
  - [ ] Agregar campos de cortesía en `appointments` (`is_courtesy`, `courtesy_guest_name`, `courtesy_guest_national_id`, `courtesy_relationship`, `courtesy_notes`).
  - [ ] Actualizar `StoreAppointmentRequest.php`, `AppointmentService.php`, `AppointmentResource.php` y el flujo frontend de creación de citas.

### 10. Modificar nombres de "Coordinación de Salud Laboral"
- **Estado:** ❌ **Falta**.
- **Por hacer:**
  - [ ] Confirmar denominación oficial nueva y actualizar `backend/resources/views/pdf/appointment_prescription.blade.php` (`COORDINACIÓN DE SALUD LABORAL Y MEDICINA PREVENTIVA`) y cualquier texto institucional relacionado.

### 11 y 16. Logo oficial de Mercal sin modificar en toda la página y comprobantes
- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Componente compartido `frontend/src/components/shared/MercalLogo.tsx` usando `next/image` sobre `frontend/public/LogoOficial.png` (optimización automática por tamaño y formato sin alterar el diseño original).
  - Integrado en `login/page.tsx` (escritorio y móvil), `AppSidebar.tsx`, `PortalSidebar.tsx`, `Header.tsx`, `PortalHeader.tsx`, `portal/page.tsx` y como favicon/ícono en `app/layout.tsx`.
  - Versión optimizada para DomPDF (`backend/public/logo-mercal-pdf.jpg`, 13 KB, 180×180 px sin canal alfa para compatibilidad sin extensión GD) integrada mediante `backend/resources/views/pdf/_logo.blade.php` en `appointment_prescription.blade.php`, `report_summary.blade.php` y `medical_leave_certificate.blade.php`.

### 12. Nombre de la página: `"SERVICIO MEDICO MERCAL C.A."`
- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Actualizado en `frontend/src/app/layout.tsx`, `(auth)/layout.tsx`, `(dashboard)/layout.tsx`, `portal/layout.tsx`, `portal/page.tsx`, todas las páginas en `app/(dashboard)/*/page.tsx`, `login/page.tsx`, `AppSidebar.tsx`, `PortalSidebar.tsx`, `Header.tsx`, `PortalHeader.tsx` y el pie del reporte PDF (`report_summary.blade.php`).

### 13. Cambiar el color de la página a tonos más pastel o blanco
- **Estado:** 🟡 **Parcial**.
- **Implementado:**
  - `frontend/src/app/globals.css`: `--sidebar` en `:root` cambiado a blanco (`#ffffff`) con acento azul pastel (`#f0f9ff`).
  - `frontend/src/components/layout/AppSidebar.tsx`: diseño claro/pastel en modo `light` (`bg-white`, texto `slate-600`, pills activos `bg-sky-50`).
  - `frontend/src/app/(auth)/login/page.tsx`: panel izquierdo degradado azul/celeste pastel suave y panel derecho blanco.
  - `frontend/src/modules/pacientes/NuevoPacienteModal.tsx`: adaptado a modo claro blanco/pastel con soporte `dark:`.
- **Por hacer:**
  - [ ] Revisar visualmente otros modales del sistema (`NuevaCitaModal`, `NuevoMedicoModal`, etc.) por si queda algún estilo oscuro que deba suavizarse.

### 14. Reposos no descargables; carga manual de escaneo por analista o supervisor
- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Backend: eliminada la ruta `medical-leaves/{medical_leave}/certificate` (`routes/api.php`) y `MedicalLeaveController::certificate()`. En `StoreMedicalLeaveRequest.php` el archivo adjunto (`attachment`: PDF, JPG, PNG máx. 10 MB) pasa a ser obligatorio (`required`), y cuando lo carga personal autorizado (analista/supervisor/staff) en `MedicalLeaveController::store` se registra directamente como `approved` con trazabilidad de quien lo cargó.
  - Frontend: retirados todos los botones de descarga de constancia generada (`AdminRepososContent.tsx`, `PortalRepososContent.tsx`, `PacienteDetalleContent.tsx`, `PortalExpedienteContent.tsx` y `apiDownloadMedicalLeaveCertificate` en `lib/api.ts`), manteniendo visible la descarga del escaneo original adjunto. Creado `frontend/src/modules/reposos/CargarReposoModal.tsx` e integrado en `AdminRepososContent.tsx` (`"Cargar Reposo Escaneado"`), además de exigir el archivo escaneado en `NuevoReposoModal.tsx`.
  - Probado en `DocumentsTest.php` (`test_medical_leave_certificate_download_is_disabled`, `test_staff_uploads_scanned_medical_leave_manually_and_attachment_is_required`).

### 15. Estadísticas descargables en documento Excel (`.xlsx`)
- **Estado:** ✅ **Listo**.
- **Implementado:**
  - Creado servicio `backend/app/Services/XlsxReportWriter.php` (generador nativo OpenXML `.xlsx` usando `ZipArchive` sin dependencias externas).
  - Actualizado `ReportController::export` para generar archivo `.xlsx` con 3 hojas (`Resumen Estadístico` con KPIs, distribución por estado, citas por especialidad, citas por médico y reposos por departamento; `Citas Médicas`; y `Reposos Médicos`), compartiendo consulta estadística en `buildReportStats()`.
  - Actualizado `frontend/src/lib/api.ts` y `frontend/src/modules/reportes/ReportesContent.tsx` con el botón `"Exportar Excel (.xlsx)"`.
  - Probado en `DocumentsTest.php` (`test_reports_export_xlsx`).

---

## Plan de Trabajo Pendiente

### Fase A — Definiciones y activos del cliente
- [x] Recibir archivo del logo oficial original de Mercal (11, 16).
- [ ] Confirmar nombre oficial exacto que reemplaza a `"Coordinación de Salud Laboral"` (10).
- [ ] Confirmar quién registra las citas de cortesía (8, 9).

### Fase B — Cierre de identidad visual y ajustes menores
- [x] Aplicar el logo original oficial en login, sidebars y PDFs (11, 16).
- [ ] Actualizar nombre de Coordinación en comprobantes PDF (10).
- [ ] Revisar visualmente los modales restantes para confirmar estética pastel/blanca uniforme (13).

### Fase C — Nuevos flujos clínicos (referencias, restricción y cortesía)
- [x] Implementar módulo de referencias desde Medicina General (4).
- [x] Aplicar restricción de citas por especialidad sin referencia ni evaluación previa (5).
- [ ] Restringir creación de citas regulares exclusivamente al empleado (8).
- [ ] Implementar citas y atenciones de cortesía para familiares no directos (9).

### Fase D — Notificaciones
- [ ] Implementar alertas internas en la campana del sistema y/o correo SMTP institucional (6).
