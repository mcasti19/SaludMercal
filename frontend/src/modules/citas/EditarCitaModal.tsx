"use client";

import { useState } from "react";
import { X, AlertCircle, ArrowRightLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { citaSchema, CitaFormValues } from "@/lib/schemas";
import { useCitasStore } from "@/modules/citas/citas.store";
import { useAuthStore } from "@/modules/auth/auth.store";
import { Cita, CitaEstado } from "@/types";
import { HORAS_DISPONIBLES, CITA_ESTADO_CONFIG } from "@/lib/constants";

interface EditarCitaModalProps {
  cita: Cita;
  onClose: () => void;
  onRefer?: (cita: Cita) => void;
}

export function EditarCitaModal({ cita, onClose, onRefer }: EditarCitaModalProps) {
  const { updateCita } = useCitasStore();
  const role = useAuthStore((s) => s.user?.role);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const isEditable = cita.estado === "PENDIENTE" || cita.estado === "CONFIRMADA";
  const canRefer =
    Boolean(onRefer) &&
    cita.especialidad.trim().toLowerCase() === "medicina general" &&
    (cita.estado === "EN_ATENCION" || cita.estado === "COMPLETADA") &&
    (role === "MEDICO" || role === "ADMIN" || role === "SUPERADMIN");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CitaFormValues>({
    resolver: zodResolver(citaSchema),
    defaultValues: {
      pacienteId: cita.pacienteId,
      medicoId: cita.medicoId,
      fecha: cita.fecha,
      hora: cita.hora,
      estado: cita.estado,
      motivo: cita.motivo,
      notas: cita.notas ?? "",
    },
  });

  const onSubmit = async (data: CitaFormValues) => {
    if (!isEditable) {
      setSubmitError("Las citas en atención, completadas o canceladas no pueden modificarse.");
      return;
    }

    setSubmitError(null);
    const scheduleChanged = data.fecha !== cita.fecha || data.hora !== cita.hora;
    const statusChanged = data.estado !== cita.estado;

    if (!scheduleChanged && !statusChanged) {
      onClose();
      return;
    }

    const ok = await updateCita(cita.id, {
      ...(scheduleChanged ? { fecha: data.fecha, hora: data.hora } : {}),
      ...(statusChanged ? { estado: data.estado as CitaEstado } : {}),
      notas: data.notas,
    });

    if (ok) {
      onClose();
    } else {
      setSubmitError(
        useCitasStore.getState().error ?? "No se pudieron actualizar los datos de la cita."
      );
    }
  };

  const ESTADOS_CITA: CitaEstado[] =
    cita.estado === "PENDIENTE"
      ? ["PENDIENTE", "CONFIRMADA", "CANCELADA"]
      : cita.estado === "CONFIRMADA"
        ? ["CONFIRMADA", "EN_ATENCION", "CANCELADA"]
        : [cita.estado];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/50">
          <div>
            <h2 className="text-slate-900 dark:text-white font-semibold">
              {isEditable ? "Editar Cita" : "Detalle de Cita"}
            </h2>
            <p className="text-slate-500 text-xs mt-0.5">{cita.id}</p>
          </div>
          <button
            id="editar-cita-close-btn"
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} id="editar-cita-form" className="p-6 space-y-4">
          {!isEditable && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Esta cita está en estado {CITA_ESTADO_CONFIG[cita.estado].label.toLowerCase()} y no puede editarse (solo se permiten cambios hasta el estado Confirmada).
              </span>
            </div>
          )}

          {submitError && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Paciente (read-only) */}
          <div className="p-3 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50">
            <p className="text-slate-500 dark:text-slate-400 text-xs">Paciente</p>
            <p className="text-slate-900 dark:text-white font-medium mt-0.5">{cita.pacienteNombre}</p>
            <p className="text-slate-500 text-xs">{cita.pacienteCedula}</p>
          </div>

          {/* Médico (read-only) */}
          <div className="p-3 rounded-xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50">
            <p className="text-slate-500 dark:text-slate-400 text-xs">Médico / Especialidad</p>
            <p className="text-slate-900 dark:text-white font-medium mt-0.5">{cita.medicoNombre}</p>
            <p className="text-slate-500 text-xs">{cita.especialidad}</p>
          </div>

          {/* Fecha & Hora */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Fecha</label>
              <input
                id="editar-cita-fecha-input"
                type="date"
                {...register("fecha")}
                disabled={!isEditable || isSubmitting}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all disabled:opacity-60"
              />
              {errors.fecha && <p className="text-red-400 text-xs">{errors.fecha.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Hora</label>
              <select
                id="editar-cita-hora-select"
                {...register("hora")}
                disabled={!isEditable || isSubmitting}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all disabled:opacity-60"
              >
                {HORAS_DISPONIBLES.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Estado */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Estado</label>
            <select
              id="editar-cita-estado-select"
              {...register("estado")}
              disabled={!isEditable || isSubmitting}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all disabled:opacity-60"
            >
              {ESTADOS_CITA.map((e) => (
                <option key={e} value={e}>{CITA_ESTADO_CONFIG[e].label}</option>
              ))}
            </select>
          </div>

          {/* Motivo */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Motivo</label>
            <textarea
              id="editar-cita-motivo-textarea"
              {...register("motivo")}
              disabled={!isEditable || isSubmitting}
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all resize-none disabled:opacity-60"
            />
            {errors.motivo && <p className="text-red-400 text-xs">{errors.motivo.message}</p>}
          </div>

          {/* Notas */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
              Notas <span className="text-slate-500">(opcional)</span>
            </label>
            <textarea
              id="editar-cita-notas-textarea"
              {...register("notas")}
              disabled={!isEditable || isSubmitting}
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all resize-none disabled:opacity-60"
            />
          </div>

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            {canRefer && onRefer && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRefer(cita);
                }}
                className="w-full py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-4 h-4" />
                Referir Paciente a Otra Especialidad
              </button>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:text-white text-sm font-medium transition-colors"
              >
                {isEditable ? "Cancelar" : "Cerrar"}
              </button>
              {isEditable && (
                <button
                  type="submit"
                  id="editar-cita-submit-btn"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-sm font-semibold hover:from-blue-400 hover:to-cyan-400 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    "Guardar Cambios"
                  )}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
