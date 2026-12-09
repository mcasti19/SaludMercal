"use client";

import { useState, useEffect } from "react";
import { X, AlertCircle, ArrowRightLeft, HeartHandshake } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { citaSchema, CitaFormValues } from "@/lib/schemas";
import { useCitasStore, getTodayLocalString } from "@/modules/citas/citas.store";
import { Paciente, Medico } from "@/types";
import { HORAS_DISPONIBLES } from "@/lib/constants";
import { apiGetDoctorAvailability } from "@/lib/api";

interface NuevaCitaModalProps {
  onClose: () => void;
  pacientes: Paciente[];
  medicos: Medico[];
  defaultPacienteId?: string;
  defaultSpecialtyId?: string;
  defaultSpecialtyName?: string;
  defaultBeneficiaryId?: string;
  defaultMotivo?: string;
  referralId?: string;
  referralNote?: string;
  onSuccess?: () => void;
}

export function NuevaCitaModal({
  onClose,
  pacientes,
  medicos,
  defaultPacienteId,
  defaultSpecialtyId,
  defaultSpecialtyName,
  defaultBeneficiaryId,
  defaultMotivo,
  referralId,
  referralNote,
  onSuccess,
}: NuevaCitaModalProps) {
  const { addCita } = useCitasStore();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [availableSlots, setAvailableSlots] = useState<string[]>(HORAS_DISPONIBLES);
  const [loadingSlots, setLoadingSlots] = useState(false);
  // Staff only book regular appointments to fulfil a referral; otherwise it is a courtesy attendance.
  const esCortesia = !referralId;
  const [cortesia, setCortesia] = useState({ nombre: "", cedula: "", parentesco: "", notas: "" });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CitaFormValues>({
    resolver: zodResolver(citaSchema),
    defaultValues: {
      pacienteId: defaultPacienteId ?? "",
      fecha: getTodayLocalString(),
      estado: "PENDIENTE",
      motivo: defaultMotivo ?? "",
    },
  });

  const eligibleMedicos = medicos.filter(
    (m) =>
      m.activo &&
      (!defaultSpecialtyId || (m.especialidadIds ?? [m.especialidadId]).includes(defaultSpecialtyId)),
  );

  const medicoId = watch("medicoId");
  const fecha = watch("fecha");
  const selectedMedico = medicos.find((m) => m.id === medicoId);

  // Fetch available slots from backend when medico or fecha changes
  useEffect(() => {
    if (!medicoId || !fecha) {
      setAvailableSlots(HORAS_DISPONIBLES);
      return;
    }

    let isMounted = true;
    setLoadingSlots(true);

    apiGetDoctorAvailability(medicoId, fecha)
      .then((res) => {
        if (!isMounted) return;
        if (res.slots && res.slots.length > 0) {
          setAvailableSlots(res.slots);
        } else {
          setAvailableSlots(HORAS_DISPONIBLES);
        }
      })
      .catch(() => {
        if (isMounted) setAvailableSlots(HORAS_DISPONIBLES);
      })
      .finally(() => {
        if (isMounted) setLoadingSlots(false);
      });

    return () => {
      isMounted = false;
    };
  }, [medicoId, fecha]);

  const onSubmit = async (data: CitaFormValues) => {
    setSubmitError(null);
    const paciente = pacientes.find((p) => p.id === data.pacienteId);
    const medico = medicos.find((m) => m.id === data.medicoId);

    if (!paciente || !medico) return;

    if (
      esCortesia &&
      (!cortesia.nombre.trim() || !cortesia.cedula.trim() || !cortesia.parentesco.trim())
    ) {
      setSubmitError("Indique nombre, cédula y parentesco del invitado de cortesía.");
      return;
    }

    const ok = await addCita({
      pacienteId: paciente.id,
      pacienteNombre: `${paciente.nombre} ${paciente.apellido}`,
      pacienteCedula: paciente.cedula,
      beneficiaryId: defaultBeneficiaryId,
      medicoId: medico.id,
      medicoNombre: `Dr. ${medico.nombre} ${medico.apellido}`,
      especialidadId: defaultSpecialtyId,
      especialidad: defaultSpecialtyName ?? medico.especialidadNombre,
      fecha: data.fecha,
      hora: data.hora,
      estado: data.estado,
      motivo: data.motivo,
      notas: data.notas,
      referralId,
      esCortesia,
      cortesia: esCortesia
        ? {
            nombre: cortesia.nombre.trim(),
            cedula: cortesia.cedula.trim(),
            parentesco: cortesia.parentesco.trim(),
            notas: cortesia.notas.trim() || undefined,
          }
        : undefined,
    });

    if (ok) {
      onSuccess?.();
      onClose();
    } else {
      setSubmitError(
        useCitasStore.getState().error ?? "No se pudo agendar la cita. Verifique la disponibilidad."
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl shadow-black/40 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700/50">
          <h2 className="text-slate-900 dark:text-white font-semibold">{esCortesia ? "Nueva Cita de Cortesía" : "Agendar Referencia Médica"}</h2>
          <button
            id="nueva-cita-close-btn"
            onClick={onClose}
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} id="nueva-cita-form" className="p-6 space-y-4">
          {referralNote && (
            <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-bold text-sky-800 dark:text-sky-300 uppercase tracking-wider">
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Referencia Médica{defaultSpecialtyName ? ` · ${defaultSpecialtyName}` : ""}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {referralNote}
              </p>
            </div>
          )}

          {esCortesia && (
            <div className="space-y-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                <HeartHandshake className="w-3.5 h-3.5" />
                Atención de cortesía
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Las citas regulares las solicita el empleado. Aquí solo se registran atenciones de
                cortesía para familiares no directos; el paciente seleccionado es el empleado que la
                autoriza.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  id="nueva-cita-cortesia-nombre"
                  value={cortesia.nombre}
                  onChange={(e) => setCortesia({ ...cortesia, nombre: e.target.value })}
                  placeholder="Nombre del invitado"
                  className="col-span-2 w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
                <input
                  id="nueva-cita-cortesia-cedula"
                  value={cortesia.cedula}
                  onChange={(e) => setCortesia({ ...cortesia, cedula: e.target.value })}
                  placeholder="Cédula"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
                <input
                  id="nueva-cita-cortesia-parentesco"
                  value={cortesia.parentesco}
                  onChange={(e) => setCortesia({ ...cortesia, parentesco: e.target.value })}
                  placeholder="Parentesco (ej. tío)"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
                <input
                  id="nueva-cita-cortesia-notas"
                  value={cortesia.notas}
                  onChange={(e) => setCortesia({ ...cortesia, notas: e.target.value })}
                  placeholder="Observaciones (opcional)"
                  className="col-span-2 w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {submitError && (
            <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Paciente */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
              Paciente
            </label>
            <select
              id="nueva-cita-paciente-select"
              {...register("pacienteId")}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
            >
              <option value="">Seleccionar paciente...</option>
              {pacientes.filter(p => p.estado === "ACTIVO").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} {p.apellido} — {p.cedula}
                </option>
              ))}
            </select>
            {errors.pacienteId && (
              <p className="text-red-400 text-xs">{errors.pacienteId.message}</p>
            )}
          </div>

          {/* Médico */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
              Médico
            </label>
            <select
              id="nueva-cita-medico-select"
              {...register("medicoId")}
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
            >
              <option value="">
                {eligibleMedicos.length === 0 && defaultSpecialtyName
                  ? `No hay médicos activos en ${defaultSpecialtyName}`
                  : "Seleccionar médico..."}
              </option>
              {eligibleMedicos.map((m) => (
                <option key={m.id} value={m.id}>
                  Dr. {m.nombre} {m.apellido} — {(m.especialidadesNombres?.length ? m.especialidadesNombres.join(", ") : m.especialidadNombre)}
                </option>
              ))}
            </select>
            {selectedMedico && (
              <p className="text-slate-500 text-xs pl-1">
                Turno: {selectedMedico.turno === "MANANA" ? "Mañana" : selectedMedico.turno === "TARDE" ? "Tarde" : "Nocturno"} · Cubículo: {selectedMedico.cubiculo}
              </p>
            )}
            {errors.medicoId && (
              <p className="text-red-400 text-xs">{errors.medicoId.message}</p>
            )}
          </div>

          {/* Fecha & Hora */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
                Fecha
              </label>
              <input
                id="nueva-cita-fecha-input"
                type="date"
                {...register("fecha")}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
              />
              {errors.fecha && (
                <p className="text-red-400 text-xs">{errors.fecha.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>Hora</span>
                {loadingSlots && (
                  <span className="text-[10px] text-blue-400 font-normal">Consultando turnos...</span>
                )}
              </label>
              <select
                id="nueva-cita-hora-select"
                {...register("hora")}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
              >
                <option value="">Seleccionar hora...</option>
                {availableSlots.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
              {errors.hora && (
                <p className="text-red-400 text-xs">{errors.hora.message}</p>
              )}
            </div>
          </div>

          {/* Motivo */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
              Motivo de la Consulta
            </label>
            <textarea
              id="nueva-cita-motivo-textarea"
              {...register("motivo")}
              rows={3}
              placeholder="Describa el motivo de la consulta..."
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all resize-none"
            />
            {errors.motivo && (
              <p className="text-red-400 text-xs">{errors.motivo.message}</p>
            )}
          </div>

          {/* Notas */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">
              Notas Adicionales <span className="text-slate-500">(opcional)</span>
            </label>
            <textarea
              id="nueva-cita-notas-textarea"
              {...register("notas")}
              rows={2}
              placeholder="Información adicional relevante..."
              className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:text-white text-sm font-medium transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              id="nueva-cita-submit-btn"
              disabled={isSubmitting}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-sm font-semibold hover:from-blue-400 hover:to-cyan-400 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Agendando...
                </>
              ) : (
                "Registrar Cita"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
