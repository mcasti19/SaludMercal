"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  AlertCircle,
  ArrowRightLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Loader2,
  User,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  ApiBeneficiary,
  ApiMedicalReferral,
  apiGetDoctorAvailability,
  apiGetMedicalReferrals,
  apiGetMyPatient,
} from "@/lib/api";
import { generarSlotsDisponibles } from "@/lib/date-utils";
import { CitaFormValues, citaSchema } from "@/lib/schemas";
import { useAuthStore } from "@/modules/auth/auth.store";
import { useCitasStore } from "@/modules/citas/citas.store";
import { useMedicosStore } from "@/modules/medicos/medicos.store";

import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const RELATIONSHIP_LABELS: Record<string, string> = {
  conyuge: "Cónyuge",
  hijo: "Hijo",
  hija: "Hija",
  padre: "Padre",
  madre: "Madre",
};

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SolicitarCitaModal({ open, onClose }: Props) {
  const { citas, addCita } = useCitasStore();
  const { medicos, especialidades } = useMedicosStore();
  const { user } = useAuthStore();

  const [selectedEspecialidad, setSelectedEspecialidad] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [serverSlots, setServerSlots] = useState<string[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  // Beneficiarios para agendar
  const [appointmentFor, setAppointmentFor] = useState<"titular" | "familiar">(
    "titular",
  );
  const [beneficiaries, setBeneficiaries] = useState<ApiBeneficiary[]>([]);
  const [pendingReferrals, setPendingReferrals] = useState<ApiMedicalReferral[]>([]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CitaFormValues>({
    resolver: zodResolver(citaSchema),
    defaultValues: {
      estado: "PENDIENTE",
      pacienteId: user?.patientId ?? user?.id ?? "",
    },
  });

  const watchMedicoId = watch("medicoId");
  const watchFecha = watch("fecha"); // Store as "yyyy-MM-dd"
  const watchHora = watch("hora");
  const watchBeneficiaryId = watch("beneficiaryId");

  const activeBeneficiaryId =
    appointmentFor === "familiar"
      ? watchBeneficiaryId || (beneficiaries[0] ? String(beneficiaries[0].id) : undefined)
      : undefined;

  const getSpecialtyEligibility = useCallback(
    (specId: string) => {
      const spec = especialidades.find((e) => e.id === specId);
      if (!spec) {
        return {
          allowed: false,
          mode: "none" as const,
          matchedReferral: undefined,
        };
      }

      if (spec.requiereCita === false) {
        return {
          allowed: false,
          mode: "walk_in" as const,
          matchedReferral: undefined,
        };
      }

      if (!spec.requiereReferencia) {
        return {
          allowed: true,
          mode: "direct" as const,
          matchedReferral: undefined,
        };
      }

      const matchedReferral = pendingReferrals.find(
        (r) =>
          String(r.target_specialty_id) === spec.id &&
          (activeBeneficiaryId
            ? String(r.beneficiary_id ?? "") === activeBeneficiaryId
            : !r.beneficiary_id),
      );
      if (matchedReferral) {
        return {
          allowed: true,
          mode: "referral" as const,
          matchedReferral,
        };
      }

      const hasCompletedVisit = citas.some(
        (c) =>
          c.estado === "COMPLETADA" &&
          (c.especialidadId ? c.especialidadId === spec.id : c.especialidad === spec.nombre) &&
          (activeBeneficiaryId
            ? c.beneficiaryId === activeBeneficiaryId
            : !c.beneficiaryId),
      );
      if (hasCompletedVisit) {
        return {
          allowed: true,
          mode: "history" as const,
          matchedReferral: undefined,
        };
      }

      return {
        allowed: false,
        mode: "blocked" as const,
        matchedReferral: undefined,
      };
    },
    [especialidades, pendingReferrals, citas, activeBeneficiaryId],
  );

  const selectedEligibility = useMemo(
    () => getSpecialtyEligibility(selectedEspecialidad),
    [getSpecialtyEligibility, selectedEspecialidad],
  );

  // Computed properties
  const medicosDisponibles = medicos.filter(
    (m) =>
      m.activo &&
      (m.especialidadIds ?? [m.especialidadId]).includes(selectedEspecialidad),
  );

  const selectedMedico = medicos.find((m) => m.id === watchMedicoId);
  const selectedDateObj = watchFecha
    ? new Date(`${watchFecha}T00:00:00`)
    : undefined;

  // Local fallback slots
  const fallbackSlots = useMemo(() => {
    if (!selectedMedico || !selectedDateObj) return [];
    return generarSlotsDisponibles(selectedMedico, selectedDateObj, citas);
  }, [selectedMedico, selectedDateObj, citas]);

  const availableSlots = serverSlots !== null ? serverSlots : fallbackSlots;

  // Fetch real slots from backend whenever doctor or date changes
  useEffect(() => {
    setValue("hora", "");
    setServerSlots(null);

    if (!watchMedicoId || !watchFecha) {
      return;
    }

    let isMounted = true;
    setLoadingSlots(true);

    apiGetDoctorAvailability(watchMedicoId, watchFecha)
      .then((res) => {
        if (!isMounted) return;
        if (res.slots && Array.isArray(res.slots)) {
          setServerSlots(res.slots);
        } else {
          setServerSlots(null);
        }
      })
      .catch(() => {
        if (isMounted) setServerSlots(null);
      })
      .finally(() => {
        if (isMounted) setLoadingSlots(false);
      });

    return () => {
      isMounted = false;
    };
  }, [watchMedicoId, watchFecha, setValue]);

  // Cargar beneficiarios y referencias pendientes del paciente al abrir el modal
  useEffect(() => {
    if (open) {
      apiGetMyPatient()
        .then((p) => {
          setBeneficiaries(p.beneficiaries ?? []);
        })
        .catch(() => {});

      apiGetMedicalReferrals({ status: "pending" })
        .then((refs) => {
          setPendingReferrals(refs);
        })
        .catch(() => {});
    }
  }, [open]);

  const handleClose = useCallback(() => {
    reset({
      estado: "PENDIENTE",
      pacienteId: user?.patientId ?? user?.id ?? "",
      fecha: "",
      hora: "",
    });
    setSelectedEspecialidad("");
    setServerSlots(null);
    setSubmitError(null);
    setIsSubmittingForm(false);
    onClose();
  }, [reset, user, onClose]);

  const onSubmit = async (data: CitaFormValues) => {
    if (!user) return;
    setIsSubmittingForm(true);
    setSubmitError(null);

    const selectedEspecialidadObj = especialidades.find(
      (e) => e.id === selectedEspecialidad,
    );

    if (!selectedEligibility.allowed) {
      setSubmitError(
        "Para solicitar una cita en esta especialidad por primera vez debe contar con una referencia de Medicina General o haber sido atendido previamente en la especialidad.",
      );
      setIsSubmittingForm(false);
      return;
    }

    try {
      const ok = await addCita({
        pacienteId: user.patientId ?? user.id,
        beneficiaryId: activeBeneficiaryId,
        pacienteNombre: `${user.nombre} ${user.apellido}`,
        pacienteCedula: user.cedula,
        medicoId: data.medicoId,
        medicoNombre: selectedMedico
          ? `Dr. ${selectedMedico.nombre} ${selectedMedico.apellido}`
          : "",
        especialidadId: selectedEspecialidad || undefined,
        especialidad:
          selectedEspecialidadObj?.nombre ||
          selectedMedico?.especialidadNombre ||
          "",
        referralId: selectedEligibility.matchedReferral
          ? String(selectedEligibility.matchedReferral.id)
          : undefined,
        fecha: data.fecha,
        hora: data.hora,
        motivo: data.motivo,
        estado: "PENDIENTE",
      });

      if (ok) {
        handleClose();
      } else {
        setSubmitError(
          useCitasStore.getState().error ??
            "No se pudo agendar la cita. Verifique la disponibilidad del horario e intente de nuevo.",
        );
      }
    } catch {
      setSubmitError("Ocurrió un error inesperado al procesar la cita.");
    } finally {
      setIsSubmittingForm(false);
    }
  };

  if (!open) return null;

  const inputCls =
    "w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all";
  const labelCls =
    "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 uppercase tracking-wider";
  const errorCls = "text-red-500 dark:text-red-400 text-xs mt-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/30 dark:bg-black/60 backdrop-blur-sm"
        onClick={() => !isSubmittingForm && handleClose()}
      />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700 shrink-0">
          <div>
            <h2 className="text-slate-900 dark:text-white font-semibold text-base">
              Solicitar Cita
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
              La cita quedará sujeta a confirmación médica
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmittingForm}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {submitError && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form
            id="solicitar-cita-form"
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-6"
          >
            {/* Selector: ¿Para quién es la cita? */}
            <div className="space-y-2">
              <label className={labelCls}>
                ¿Para quién es la consulta médica? *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAppointmentFor("titular");
                    setValue("beneficiaryId", undefined);
                  }}
                  className={cn(
                    "flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer",
                    appointmentFor === "titular"
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-400 font-semibold ring-1 ring-emerald-500/30"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600",
                  )}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs truncate font-semibold">
                      Para mí (Titular)
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {user?.nombre} {user?.apellido}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAppointmentFor("familiar");
                    if (beneficiaries.length > 0) {
                      setValue("beneficiaryId", String(beneficiaries[0].id));
                    }
                  }}
                  className={cn(
                    "flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer",
                    appointmentFor === "familiar"
                      ? "bg-emerald-500/15 border-emerald-500 text-emerald-400 font-semibold ring-1 ring-emerald-500/30"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600",
                  )}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs truncate font-semibold">
                      Para un Familiar
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      Hijo/a, Cónyuge o Padres
                    </p>
                  </div>
                </button>
              </div>

              {/* Selector de familiar beneficiario */}
              {appointmentFor === "familiar" && (
                <div className="pt-2 animate-in fade-in slide-in-from-top-1 duration-150">
                  {beneficiaries.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        No tienes familiares registrados. Solicita su inclusión
                        en la recepción médica de tu sede.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-400">
                        Seleccione el familiar beneficiario *
                      </label>
                      <select
                        className={inputCls}
                        value={
                          watch("beneficiaryId") ??
                          (beneficiaries[0] ? String(beneficiaries[0].id) : "")
                        }
                        onChange={(e) =>
                          setValue("beneficiaryId", e.target.value)
                        }
                      >
                        {beneficiaries.map((b) => (
                          <option key={b.id} value={String(b.id)}>
                            {b.first_name} {b.last_name} (
                            {RELATIONSHIP_LABELS[
                              b.relationship.toLowerCase()
                            ] ?? b.relationship}
                            ) {b.national_id ? `— C.I. ${b.national_id}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Especialidad & Medico */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Especialidad requerida *</label>
                <select
                  className={inputCls}
                  value={selectedEspecialidad}
                  onChange={(e) => {
                    setSelectedEspecialidad(e.target.value);
                    setValue("medicoId", "");
                  }}
                  disabled={isSubmittingForm}
                >
                  <option value="">Seleccione...</option>
                  {especialidades.map((e) => {
                    const elig = getSpecialtyEligibility(e.id);
                    const suffix =
                      elig.mode === "walk_in"
                        ? " (Sin cita · Orden de llegada)"
                        : elig.mode === "referral"
                          ? " (Con referencia)"
                          : elig.mode === "blocked"
                            ? " (Requiere referencia)"
                            : "";
                    return (
                      <option key={e.id} value={e.id}>
                        {e.nombre}
                        {suffix}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className={labelCls}>Médico *</label>
                <select
                  {...register("medicoId")}
                  className={inputCls}
                  disabled={!selectedEspecialidad || selectedEligibility.mode === "walk_in" || isSubmittingForm}
                >
                  <option value="">Seleccione un médico...</option>
                  {medicosDisponibles.map((m) => (
                    <option key={m.id} value={m.id}>
                      Dr. {m.nombre} {m.apellido} - Turno{" "}
                      {m.turno.toLowerCase()}
                    </option>
                  ))}
                </select>
                {errors.medicoId && (
                  <p className={errorCls}>{errors.medicoId.message}</p>
                )}
              </div>
            </div>

            {selectedEspecialidad && selectedEligibility.mode === "walk_in" && (
              <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Atención por orden de llegada (sin cita previa)
                  </p>
                  <p className="leading-relaxed opacity-90">
                    Para Medicina General y Pediatría no necesitas solicitar cita previa. Acude directamente al servicio médico de tu sede y el médico registrará tu asistencia.
                  </p>
                </div>
              </div>
            )}

            {selectedEspecialidad && selectedEligibility.mode === "blocked" && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    Requiere evaluación previa en Medicina General
                  </p>
                  <p className="leading-relaxed opacity-90">
                    Para agendar por primera vez en esta especialidad, primero debes asistir a consulta de Medicina General y contar con una referencia médica, o haber completado una cita previa en la especialidad.
                  </p>
                </div>
              </div>
            )}

            {selectedEspecialidad &&
              selectedEligibility.mode === "referral" &&
              selectedEligibility.matchedReferral && (
                <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-300 text-xs flex items-start gap-2.5">
                  <ArrowRightLeft className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Referencia médica activa ({selectedEligibility.matchedReferral.code})
                    </p>
                    <p className="leading-relaxed opacity-90">
                      Emitida desde Medicina General
                      {selectedEligibility.matchedReferral.referring_doctor
                        ? ` · Dr. ${selectedEligibility.matchedReferral.referring_doctor.first_name} ${selectedEligibility.matchedReferral.referring_doctor.last_name}`
                        : ""}
                      : &ldquo;{selectedEligibility.matchedReferral.notes}&rdquo;
                    </p>
                  </div>
                </div>
              )}

            {selectedEspecialidad && selectedEligibility.mode === "history" && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Habilitada por consulta completada previamente en esta especialidad.
                </span>
              </div>
            )}

            {/* Fecha y Hora Interactivas */}
            <div className="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-4">
              <div>
                <label className={labelCls}>Fecha de la Cita *</label>
                <Controller
                  control={control}
                  name="fecha"
                  render={({ field }) => (
                    <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          disabled={!watchMedicoId || isSubmittingForm}
                          className={cn(
                            "w-full flex items-center justify-between px-3 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-sm transition-all text-left font-normal",
                            !watchMedicoId
                              ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-700 text-slate-400"
                              : "border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-emerald-500/50 hover:ring-2 hover:ring-emerald-500/10",
                            errors.fecha && "border-red-500",
                          )}
                        >
                          <span>
                            {field.value
                              ? format(
                                  new Date(`${field.value}T00:00:00`),
                                  "EEEE, d 'de' MMMM yyyy",
                                  { locale: es },
                                )
                              : "Seleccione un día del calendario..."}
                          </span>
                          <CalendarIcon className="w-4 h-4 text-emerald-500 opacity-70" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={
                            field.value
                              ? new Date(`${field.value}T00:00:00`)
                              : undefined
                          }
                          onSelect={(date) => {
                            if (date) {
                              field.onChange(format(date, "yyyy-MM-dd"));
                              setCalendarOpen(false);
                            }
                          }}
                          disabled={(date) => {
                            const today = new Date();
                            today.setHours(0, 0, 0, 0);

                            // Deshabilitar si es en el pasado
                            if (date < today) return true;

                            // Deshabilitar si el día de la semana no está en los diasLaborables del medico
                            if (selectedMedico?.diasLaborables) {
                              const dayOfWeek = date.getDay(); // 0=Dom, 1=Lun, etc
                              if (
                                !selectedMedico.diasLaborables.includes(
                                  dayOfWeek,
                                )
                              ) {
                                return true;
                              }
                            }

                            // Por defecto no permitir domingos (0) si el médico no tiene configurado
                            return !selectedMedico && date.getDay() === 0;
                          }}
                          className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-xl shadow-xl p-3"
                          classNames={{
                            day: "hover:bg-emerald-50 dark:hover:bg-emerald-500/20 rounded-md transition-colors",
                            today: "bg-slate-100 dark:bg-slate-800 font-bold",
                          }}
                          locale={es}
                        />
                      </PopoverContent>
                    </Popover>
                  )}
                />
                {errors.fecha && (
                  <p className={errorCls}>{errors.fecha.message}</p>
                )}
                {!watchMedicoId && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Debe seleccionar un médico primero para ver disponibilidad.
                  </p>
                )}
              </div>

              {watchFecha && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/50">
                  <div className="flex items-center justify-between mb-2">
                    <label className={labelCls}>Bloques Disponibles *</label>
                    {loadingSlots && (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                        <Loader2 className="w-3 h-3 animate-spin" /> Consultando
                        agenda...
                      </span>
                    )}
                  </div>
                  {availableSlots.length > 0 ? (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          disabled={isSubmittingForm}
                          onClick={() =>
                            setValue("hora", slot, { shouldValidate: true })
                          }
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 cursor-pointer",
                            watchHora === slot
                              ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
                              : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/50 hover:bg-emerald-50 dark:hover:bg-emerald-500/10",
                          )}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {slot}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-center">
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {loadingSlots
                          ? "Cargando horarios disponibles..."
                          : "No hay horas disponibles para este día. Por favor, seleccione otra fecha."}
                      </p>
                    </div>
                  )}
                  {errors.hora && (
                    <p className={errorCls}>{errors.hora.message}</p>
                  )}
                </div>
              )}
            </div>

            {/* Motivo */}
            <div>
              <label className={labelCls}>Motivo de la consulta *</label>
              <textarea
                {...register("motivo")}
                placeholder="Describa sus síntomas o razón de la cita..."
                className={inputCls}
                rows={3}
                disabled={isSubmittingForm}
              />
              {errors.motivo && (
                <p className={errorCls}>{errors.motivo.message}</p>
              )}
            </div>

            {/* Ocultamos pacienteId ya que es autoasignado */}
            <input
              type="hidden"
              {...register("pacienteId")}
              value={user?.patientId ?? user?.id}
            />
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmittingForm}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="solicitar-cita-form"
            disabled={isSubmittingForm || !watchHora || !selectedEligibility.allowed}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white text-sm font-semibold shadow-md shadow-emerald-500/20 transition-all disabled:opacity-60 cursor-pointer"
          >
            {isSubmittingForm && <Loader2 className="w-4 h-4 animate-spin" />}
            Enviar Solicitud
          </button>
        </div>
      </div>
    </div>
  );
}
