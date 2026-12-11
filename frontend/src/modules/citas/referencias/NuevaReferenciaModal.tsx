"use client";

import { ReferenciaFormValues, referenciaSchema } from "@/lib/schemas";
import { useMedicosStore } from "@/modules/medicos/medicos.store";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRightLeft, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useReferenciasStore } from "./referencias.store";

interface NuevaReferenciaModalProps {
  open: boolean;
  onClose: () => void;
  pacienteId: string;
  pacienteNombre: string;
  pacienteCedula?: string;
  beneficiaryId?: string;
  citaOrigenId?: string;
  medicoEmisorId?: string;
  onSuccess?: () => void;
}

export function NuevaReferenciaModal({
  open,
  onClose,
  pacienteId,
  pacienteNombre,
  pacienteCedula,
  beneficiaryId,
  citaOrigenId,
  medicoEmisorId,
  onSuccess,
}: NuevaReferenciaModalProps) {
  const { especialidades, fetchEspecialidades } = useMedicosStore();
  const addReferencia = useReferenciasStore((s) => s.addReferencia);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReferenciaFormValues>({
    resolver: zodResolver(referenciaSchema),
    defaultValues: { priority: "normal", targetSpecialtyId: "", notes: "" },
  });

  useEffect(() => {
    if (open && especialidades.length === 0) {
      void fetchEspecialidades();
    }
    if (!open) {
      reset({ priority: "normal", targetSpecialtyId: "", notes: "" });
      setSubmitError(null);
    }
  }, [open, especialidades.length, fetchEspecialidades, reset]);

  if (!open) return null;

  const targetSpecialties = especialidades.filter(
    (e) => e.nombre.trim().toLowerCase() !== "medicina general",
  );

  const onSubmit = async (data: ReferenciaFormValues) => {
    setSubmitError(null);
    const ok = await addReferencia({
      pacienteId,
      beneficiaryId,
      citaOrigenId,
      medicoEmisorId,
      targetSpecialtyId: data.targetSpecialtyId,
      priority: data.priority,
      notes: data.notes,
    });

    if (ok) {
      onSuccess?.();
      onClose();
    } else {
      setSubmitError(
        useReferenciasStore.getState().error ??
          "No se pudo emitir la referencia médica.",
      );
    }
  };

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 transition-all";
  const labelCls =
    "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 uppercase tracking-wider";
  const errorCls = "text-red-500 dark:text-red-400 text-xs mt-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 bg-sky-50/70 dark:bg-slate-950/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-slate-900 dark:text-white font-bold text-base">
                Referir a Otra Especialidad
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                La nota será visible en Recepción para agendar con el
                especialista.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="p-6 space-y-4 overflow-y-auto"
        >
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
              Paciente
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
              {pacienteNombre} {pacienteCedula ? `· ${pacienteCedula}` : ""}
            </p>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Especialidad Destino *</label>
              <select {...register("targetSpecialtyId")} className={inputCls}>
                <option value="">Seleccione especialidad...</option>
                {targetSpecialties.map((esp) => (
                  <option key={esp.id} value={esp.id}>
                    {esp.nombre}
                  </option>
                ))}
              </select>
              {errors.targetSpecialtyId && (
                <p className={errorCls}>{errors.targetSpecialtyId.message}</p>
              )}
            </div>

            <div>
              <label className={labelCls}>Prioridad *</label>
              <select {...register("priority")} className={inputCls}>
                <option value="normal">Normal</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>
              Nota Clínica / Motivo para Recepción *
            </label>
            <textarea
              {...register("notes")}
              rows={4}
              placeholder="Describa la razón de la referencia y las indicaciones para que recepción agende al paciente..."
              className={`${inputCls} resize-none`}
            />
            {errors.notes && <p className={errorCls}>{errors.notes.message}</p>}
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Emitir Referencia
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
