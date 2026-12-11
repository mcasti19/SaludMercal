"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Search,
  CalendarClock,
  Filter,
  RefreshCw,
  AlertCircle,
  Download,
  Loader2,
  ArrowRightLeft,
  CalendarPlus,
  FilePlus2,
} from "lucide-react";
import { useCitasStore } from "@/modules/citas/citas.store";
import { usePacientesStore } from "@/modules/pacientes/pacientes.store";
import { useMedicosStore } from "@/modules/medicos/medicos.store";
import { useAuthStore } from "@/modules/auth/auth.store";
import { useReferenciasStore } from "./referencias/referencias.store";
import { CitaEstadoBadge } from "@/components/shared/CitaEstadoBadge";
import { CitaEstado, Cita, ReferenciaMedica } from "@/types";
import { formatDate, formatTime } from "@/lib/utils";
import { CITA_ESTADO_CONFIG } from "@/lib/constants";
import { NuevaCitaModal } from "./NuevaCitaModal";
import { EditarCitaModal } from "./EditarCitaModal";
import { NuevaReferenciaModal } from "./referencias/NuevaReferenciaModal";
import { CargarReposoModal } from "@/modules/reposos/CargarReposoModal";
import { apiDownloadAppointmentMedicalReport, downloadBlobAsFile } from "@/lib/api";

const ESTADOS: Array<CitaEstado | "TODAS"> = [
  "TODAS",
  "PENDIENTE",
  "CONFIRMADA",
  "EN_ATENCION",
  "COMPLETADA",
  "CANCELADA",
];

export function CitasContent() {
  const {
    citas,
    search,
    setSearch,
    filterEstado,
    setFilterEstado,
    updateEstado,
    fetchCitas,
    isLoading,
    error,
  } = useCitasStore();
  const { medicos, fetchMedicos } = useMedicosStore();
  const { pacientes, fetchPacientes } = usePacientesStore();
  const role = useAuthStore((s) => s.user?.role);
  const { referencias, fetchReferencias, cancelReferencia } = useReferenciasStore();
  const [showNuevaModal, setShowNuevaModal] = useState(false);
  const [citaToEdit, setCitaToEdit] = useState<Cita | null>(null);
  const [citaToRefer, setCitaToRefer] = useState<Cita | null>(null);
  const [citaForLeave, setCitaForLeave] = useState<Cita | null>(null);
  const [referenciaToSchedule, setReferenciaToSchedule] = useState<ReferenciaMedica | null>(null);
  const [downloadingPrescriptionId, setDownloadingPrescriptionId] = useState<string | null>(null);

  const canCreateAppointment =
    role === "RECEPCION" || role === "ADMIN" || role === "SUPERVISOR_AREA" || role === "SUPERADMIN";
  const canEmitReferral = role === "MEDICO" || role === "ADMIN" || role === "SUPERVISOR_AREA" || role === "SUPERADMIN";
  const canScheduleReferral = role === "RECEPCION" || role === "ADMIN" || role === "SUPERVISOR_AREA" || role === "SUPERADMIN";
  const canUploadLeave = role === "SUPERVISOR_AREA";
  const pendingReferencias = useMemo(
    () => referencias.filter((r) => r.estado === "PENDIENTE"),
    [referencias],
  );

  const handleDownloadMedicalReport = async (cita: Cita) => {
    try {
      setDownloadingPrescriptionId(cita.id);
      const blob = await apiDownloadAppointmentMedicalReport(cita.id);
      downloadBlobAsFile(blob, `informe-medico-${cita.id}.pdf`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error al descargar el informe médico");
    } finally {
      setDownloadingPrescriptionId(null);
    }
  };

  useEffect(() => {
    fetchCitas();
    if (role !== "MEDICO") {
      fetchMedicos();
      fetchPacientes();
    }
    fetchReferencias({ status: "pending" });
  }, [role, fetchCitas, fetchMedicos, fetchPacientes, fetchReferencias]);

  const filtered = useMemo(() => {
    let result = citas;
    if (filterEstado !== "TODAS") {
      result = result.filter((c) => c.estado === filterEstado);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.pacienteNombre.toLowerCase().includes(q) ||
          c.pacienteCedula.toLowerCase().includes(q) ||
          c.medicoNombre.toLowerCase().includes(q) ||
          c.especialidad.toLowerCase().includes(q) ||
          c.motivo.toLowerCase().includes(q)
      );
    }
    return result.sort((a, b) => {
      const da = new Date(`${a.fecha}T${a.hora}`).getTime();
      const db = new Date(`${b.fecha}T${b.hora}`).getTime();
      return db - da;
    });
  }, [citas, search, filterEstado]);

  return (
    <div className="p-6 space-y-6">
      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-slate-900 dark:text-white text-2xl font-bold">Citas Médicas</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Gestión y seguimiento de citas — {citas.length} registros totales
          </p>
        </div>
        {canCreateAppointment && (
          <button
            id="citas-nueva-btn"
            onClick={() => setShowNuevaModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-sm font-semibold hover:from-blue-400 hover:to-cyan-400 transition-all shadow-lg shadow-blue-500/20 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nueva Cita de Cortesía
          </button>
        )}
      </div>

      {/* Pending Referrals Inbox for Reception / Staff */}
      {canScheduleReferral && pendingReferencias.length > 0 && (
        <section className="rounded-2xl bg-sky-50/80 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Referencias de Medicina General por Agendar
              </h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-600 text-white">
                {pendingReferencias.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              Notas emitidas por Medicina General para ubicar al paciente en la especialidad indicada
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {pendingReferencias.map((ref) => (
              <div
                key={ref.id}
                className="bg-white dark:bg-slate-900/80 border border-sky-100 dark:border-slate-700 rounded-xl p-4 flex flex-col justify-between gap-3 shadow-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white text-sm">
                        {ref.pacienteNombre}
                        {ref.pacienteCedula ? ` · ${ref.pacienteCedula}` : ""}
                      </p>
                      {ref.beneficiaryNombre && (
                        <p className="text-xs text-slate-500">Beneficiario: {ref.beneficiaryNombre}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          ref.prioridad === "urgent"
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                            : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                        }`}
                      >
                        {ref.prioridad === "urgent" ? "Urgente" : "Normal"}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300">
                        {ref.especialidadDestinoNombre}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Refiere: <span className="font-medium text-slate-700 dark:text-slate-300">{ref.medicoEmisorNombre}</span> · {formatDate(ref.creadoEn)}
                  </p>

                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-white">Nota médica: </span>
                    {ref.notas}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void cancelReferencia(ref.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    onClick={() => setReferenciaToSchedule(ref)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Agendar en {ref.especialidadDestinoNombre}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            id="citas-search-input"
            type="text"
            placeholder="Buscar por paciente, médico, especialidad..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all"
          />
        </div>

        {/* Estado filter */}
        <div className="flex items-center gap-2 shrink-0">
          <Filter className="w-4 h-4 text-slate-500" />
          <select
            id="citas-estado-filter"
            value={filterEstado}
            onChange={(e) => setFilterEstado(e.target.value as CitaEstado | "TODAS")}
            className="px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
          >
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>
                {estado === "TODAS" ? "Todos los estados" : CITA_ESTADO_CONFIG[estado].label}
              </option>
            ))}
          </select>
        </div>

        {/* Reset */}
        <button
          id="citas-reset-filter-btn"
          onClick={() => { setSearch(""); setFilterEstado("TODAS"); }}
          className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-white text-sm transition-colors shrink-0"
          title="Limpiar filtros"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Status chips */}
      <div className="flex flex-wrap gap-2">
        {ESTADOS.map((estado) => {
          const count =
            estado === "TODAS"
              ? citas.length
              : citas.filter((c) => c.estado === estado).length;
          const isActive = filterEstado === estado;
          return (
            <button
              key={estado}
              id={`citas-chip-${estado}`}
              onClick={() => setFilterEstado(estado)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                isActive
                  ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                  : "bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-slate-600 hover:text-slate-600 dark:text-slate-300"
              }`}
            >
              {estado === "TODAS" ? "Todas" : CITA_ESTADO_CONFIG[estado].label}
              <span className={`px-1.5 py-0.5 rounded-full text-xs ${isActive ? "bg-blue-500/30" : "bg-slate-700"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl overflow-hidden">
        {isLoading && citas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin mb-3" />
            <p className="text-slate-500 dark:text-slate-400 font-medium">Cargando citas médicas...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <CalendarClock className="w-12 h-12 text-slate-600 mb-3" />
            <p className="text-slate-500 dark:text-slate-400 font-medium">No se encontraron citas</p>
            <p className="text-slate-600 text-sm mt-1">
              {search || filterEstado !== "TODAS"
                ? "Intente ajustar los filtros de búsqueda"
                : "Registre una nueva cita para comenzar"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-800/30">
                  <th className="px-5 py-3 text-left text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Paciente
                  </th>
                  <th className="px-5 py-3 text-left text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Médico / Especialidad
                  </th>
                  <th className="px-5 py-3 text-left text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Fecha &amp; Hora
                  </th>
                  <th className="px-5 py-3 text-left text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Motivo
                  </th>
                  <th className="px-5 py-3 text-left text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Estado
                  </th>
                  <th className="px-5 py-3 text-right text-slate-500 dark:text-slate-400 font-medium text-xs uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cita) => (
                  <tr
                    key={cita.id}
                    className="border-b border-slate-700/30 hover:bg-slate-700/20 transition-colors group"
                  >
                    <td className="px-5 py-3.5">
                      <p className="text-slate-900 dark:text-white font-medium">{cita.pacienteNombre}</p>
                      <p className="text-slate-500 text-xs">{cita.pacienteCedula}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-600 dark:text-slate-300">{cita.medicoNombre}</p>
                      <p className="text-slate-500 text-xs">{cita.especialidad}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-600 dark:text-slate-300">{formatDate(cita.fecha)}</p>
                      <p className="text-slate-500 text-xs">{formatTime(cita.hora)}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-[180px]">
                      <p className="text-slate-600 dark:text-slate-300 text-xs truncate">{cita.motivo}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <CitaEstadoBadge estado={cita.estado} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {cita.estado === "PENDIENTE" && (
                          <button
                            onClick={() => updateEstado(cita.id, "CONFIRMADA")}
                            className="px-2 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs font-medium transition-colors"
                          >
                            Confirmar
                          </button>
                        )}
                        {cita.estado === "CONFIRMADA" && (
                          <button
                            onClick={() => updateEstado(cita.id, "EN_ATENCION")}
                            className="px-2 py-1 rounded-lg bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 text-xs font-medium transition-colors"
                          >
                            Atender
                          </button>
                        )}
                        {cita.estado === "EN_ATENCION" && (
                          <button
                            onClick={() => updateEstado(cita.id, "COMPLETADA")}
                            className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-medium transition-colors"
                          >
                            Completar
                          </button>
                        )}
                        {cita.estado === "COMPLETADA" && (
                          <button
                            onClick={() => handleDownloadMedicalReport(cita)}
                            disabled={downloadingPrescriptionId === cita.id}
                            title="Descargar Informe Médico (PDF)"
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium transition-colors border border-emerald-200 dark:border-emerald-500/20 disabled:opacity-50"
                          >
                            {downloadingPrescriptionId === cita.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            Informe Médico
                          </button>
                        )}
                        {canUploadLeave && cita.estado === "COMPLETADA" && (
                          <button
                            type="button"
                            onClick={() => setCitaForLeave(cita)}
                            title="Cargar reposo médico escaneado o foto"
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-medium transition-colors border border-amber-200 dark:border-amber-500/20 cursor-pointer"
                          >
                            <FilePlus2 className="w-3.5 h-3.5" />
                            Reposo
                          </button>
                        )}
                        {canEmitReferral &&
                          cita.especialidad.trim().toLowerCase() === "medicina general" &&
                          (cita.estado === "EN_ATENCION" || cita.estado === "COMPLETADA") && (
                            <button
                              onClick={() => setCitaToRefer(cita)}
                              title="Emitir referencia a otra especialidad"
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-medium transition-colors border border-sky-200 dark:border-sky-500/20 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Referir
                            </button>
                          )}
                        {(cita.estado === "PENDIENTE" || cita.estado === "CONFIRMADA") && (
                          <button
                            onClick={() => setCitaToEdit(cita)}
                            className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors"
                          >
                            Editar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Count info */}
      {filtered.length > 0 && (
        <p className="text-slate-500 text-xs text-right">
          Mostrando {filtered.length} de {citas.length} citas
        </p>
      )}

      {/* Modals */}
      {showNuevaModal && (
        <NuevaCitaModal
          onClose={() => setShowNuevaModal(false)}
          pacientes={pacientes}
          medicos={medicos}
        />
      )}
      {referenciaToSchedule && (
        <NuevaCitaModal
          onClose={() => setReferenciaToSchedule(null)}
          pacientes={pacientes}
          medicos={medicos}
          defaultPacienteId={referenciaToSchedule.pacienteId}
          defaultBeneficiaryId={referenciaToSchedule.beneficiaryId}
          defaultSpecialtyId={referenciaToSchedule.especialidadDestinoId}
          defaultSpecialtyName={referenciaToSchedule.especialidadDestinoNombre}
          defaultMotivo={`Referencia Medicina General (${referenciaToSchedule.especialidadDestinoNombre})`}
          referralId={referenciaToSchedule.id}
          referralNote={referenciaToSchedule.notas}
          onSuccess={() => {
            void fetchReferencias({ status: "pending" });
            void fetchCitas();
          }}
        />
      )}
      {citaToEdit && (
        <EditarCitaModal
          cita={citaToEdit}
          onClose={() => setCitaToEdit(null)}
          onRefer={(c) => setCitaToRefer(c)}
        />
      )}
      {citaToRefer && (
        <NuevaReferenciaModal
          open
          onClose={() => setCitaToRefer(null)}
          pacienteId={citaToRefer.pacienteId}
          pacienteNombre={citaToRefer.pacienteNombre}
          pacienteCedula={citaToRefer.pacienteCedula}
          beneficiaryId={citaToRefer.beneficiaryId}
          citaOrigenId={citaToRefer.id}
          medicoEmisorId={citaToRefer.medicoId}
          onSuccess={() => void fetchReferencias({ status: "pending" })}
        />
      )}
      <CargarReposoModal
        open={Boolean(citaForLeave)}
        onClose={() => setCitaForLeave(null)}
        defaultPatientId={citaForLeave?.pacienteId}
        defaultDoctorId={citaForLeave?.medicoId}
        defaultAppointmentId={citaForLeave?.id}
      />
    </div>
  );
}
