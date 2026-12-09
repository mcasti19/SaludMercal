"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Camera, FileImage, Image as ImageIcon, Loader2, Search, Upload, X } from "lucide-react";
import { reposoSchema, ReposoFormValues } from "@/lib/schemas";
import { useRepososStore } from "./reposos.store";
import { usePacientesStore } from "@/modules/pacientes/pacientes.store";
import { useMedicosStore } from "@/modules/medicos/medicos.store";

interface CargarReposoModalProps {
  open: boolean;
  onClose: () => void;
  defaultPatientId?: string;
  defaultDoctorId?: string;
  defaultAppointmentId?: string;
  onSuccess?: () => void;
}

const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Modal used by reception/analysts/supervisors to upload scanned or photographed medical leaves.
 */
export function CargarReposoModal({
  open,
  onClose,
  defaultPatientId,
  defaultDoctorId,
  defaultAppointmentId,
  onSuccess,
}: CargarReposoModalProps) {
  const { addReposo } = useRepososStore();
  const { pacientes, fetchPacientes } = usePacientesStore();
  const { medicos, fetchMedicos } = useMedicosStore();

  const [patientId, setPatientId] = useState(defaultPatientId ?? "");
  const [patientQuery, setPatientQuery] = useState("");
  const [doctorId, setDoctorId] = useState(defaultDoctorId ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ReposoFormValues>({
    resolver: zodResolver(reposoSchema),
    defaultValues: { medicoTratante: "Médico Tratante" },
  });

  useEffect(() => {
    if (!open) return;
    setPatientId(defaultPatientId ?? "");
    setPatientQuery("");
    setDoctorId(defaultDoctorId ?? "");
    if (pacientes.length === 0) fetchPacientes();
    if (medicos.length === 0) fetchMedicos();
  }, [open, defaultPatientId, defaultDoctorId, pacientes.length, medicos.length, fetchPacientes, fetchMedicos]);

  useEffect(() => {
    if (!open || !doctorId) return;
    const doc = medicos.find((m) => m.id === doctorId);
    if (doc) {
      setValue("medicoTratante", `Dr. ${doc.nombre} ${doc.apellido}`);
    }
  }, [open, doctorId, medicos, setValue]);

  const filteredPacientes = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return pacientes;
    return pacientes.filter(
      (p) =>
        p.id === patientId ||
        p.cedula.toLowerCase().includes(q) ||
        `${p.nombre} ${p.apellido}`.toLowerCase().includes(q),
    );
  }, [pacientes, patientQuery, patientId]);

  const handleClose = () => {
    reset({ medicoTratante: "Médico Tratante" });
    setPatientId(defaultPatientId ?? "");
    setPatientQuery("");
    setDoctorId(defaultDoctorId ?? "");
    setSelectedFile(null);
    setPreviewUrl(null);
    setSubmitError(null);
    setIsSubmittingForm(false);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      setSubmitError("Solo se permiten archivos PDF, JPG o PNG.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setSubmitError("El archivo escaneado supera el límite de 10 MB.");
      return;
    }

    setSubmitError(null);
    setSelectedFile(file);

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setPreviewUrl(base64);
        setValue("adjuntoBase64", base64);
      };
      reader.readAsDataURL(file);
    } else {
      setPreviewUrl(file.name);
      setValue("adjuntoBase64", file.name);
    }
  };

  const onSubmit = async (data: ReposoFormValues) => {
    if (!patientId) {
      setSubmitError("Seleccione el paciente o empleado.");
      return;
    }
    if (!selectedFile) {
      setSubmitError("Debe adjuntar el reposo manuscrito escaneado (PDF, JPG o PNG).");
      return;
    }

    setIsSubmittingForm(true);
    setSubmitError(null);

    try {
      const selectedPatient = pacientes.find((p) => p.id === patientId);
      const selectedDoctor = medicos.find((m) => m.id === doctorId);

      const ok = await addReposo(
        {
          ...data,
          empleadoId: patientId,
          empleadoNombre: selectedPatient ? `${selectedPatient.nombre} ${selectedPatient.apellido}` : "Paciente",
          medicoTratante: selectedDoctor ? `Dr. ${selectedDoctor.nombre} ${selectedDoctor.apellido}` : data.medicoTratante,
          doctorId: doctorId || undefined,
          appointmentId: defaultAppointmentId,
          adjuntoBase64: previewUrl || undefined,
        },
        selectedFile
      );

      if (ok) {
        onSuccess?.();
        handleClose();
      } else {
        setSubmitError(useRepososStore.getState().error ?? "No se pudo registrar el reposo escaneado.");
      }
    } catch {
      setSubmitError("Ocurrió un error al cargar el reposo.");
    } finally {
      setIsSubmittingForm(false);
    }
  };

  if (!open) return null;

  const inputCls =
    "w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all";
  const labelCls = "block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 uppercase tracking-wider";
  const errorCls = "text-red-500 dark:text-red-400 text-xs mt-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" onClick={() => !isSubmittingForm && handleClose()} />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-700 shrink-0">
          <div>
            <h2 className="text-slate-900 dark:text-white font-semibold text-base">Cargar Reposo Escaneado</h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
              Registro manual del reposo manuscrito emitido por el médico tratante
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmittingForm}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitError && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="cargar-reposo-manual-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className={labelCls}>Paciente / Empleado *</label>
              {!defaultPatientId && (
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={patientQuery}
                    onChange={(e) => setPatientQuery(e.target.value)}
                    placeholder="Filtrar paciente por cédula o nombre..."
                    disabled={isSubmittingForm}
                    className={`${inputCls} pl-8 py-2 text-xs`}
                  />
                </div>
              )}
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                disabled={isSubmittingForm || Boolean(defaultPatientId)}
                className={inputCls}
              >
                <option value="">Seleccione un paciente...</option>
                {filteredPacientes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.cedula} · {p.nombre} {p.apellido}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Fecha Inicio *</label>
                <input type="date" {...register("fechaInicio")} className={inputCls} disabled={isSubmittingForm} />
                {errors.fechaInicio && <p className={errorCls}>{errors.fechaInicio.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Fecha Fin *</label>
                <input type="date" {...register("fechaFin")} className={inputCls} disabled={isSubmittingForm} />
                {errors.fechaFin && <p className={errorCls}>{errors.fechaFin.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tipo de Reposo *</label>
                <select {...register("tipo")} className={inputCls} disabled={isSubmittingForm}>
                  <option value="">Seleccione...</option>
                  <option value="ENFERMEDAD">Enfermedad Común</option>
                  <option value="LABORAL">Enfermedad Laboral</option>
                  <option value="ACCIDENTE">Accidente</option>
                  <option value="MATERNIDAD">Maternidad</option>
                </select>
                {errors.tipo && <p className={errorCls}>{errors.tipo.message}</p>}
              </div>
              <div>
                <label className={labelCls}>Médico del Servicio (Opcional)</label>
                <select
                  value={doctorId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setDoctorId(id);
                    const doc = medicos.find((m) => m.id === id);
                    setValue("medicoTratante", doc ? `Dr. ${doc.nombre} ${doc.apellido}` : "Médico Tratante");
                  }}
                  disabled={isSubmittingForm}
                  className={inputCls}
                >
                  <option value="">Médico externo / manual</option>
                  {medicos.map((m) => (
                    <option key={m.id} value={m.id}>
                      Dr. {m.nombre} {m.apellido}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!doctorId && (
              <div>
                <label className={labelCls}>Nombre del Médico Tratante *</label>
                <input {...register("medicoTratante")} placeholder="Dr. Nombre Apellido" className={inputCls} disabled={isSubmittingForm} />
                {errors.medicoTratante && <p className={errorCls}>{errors.medicoTratante.message}</p>}
              </div>
            )}

            <div>
              <label className={labelCls}>Diagnóstico / Resumen *</label>
              <textarea
                {...register("diagnostico")}
                rows={2}
                placeholder="Detalle registrado en el reposo manuscrito..."
                className={inputCls}
                disabled={isSubmittingForm}
              />
              {errors.diagnostico && <p className={errorCls}>{errors.diagnostico.message}</p>}
            </div>

            <div>
              <label className={labelCls}>Reposo Digitalizado (Foto o Escaneo) * · máx. 10 MB</label>
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <button
                  type="button"
                  onClick={() => !isSubmittingForm && fileInputRef.current?.click()}
                  disabled={isSubmittingForm}
                  className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Subir Escaneo / Archivo
                </button>
                <button
                  type="button"
                  onClick={() => !isSubmittingForm && cameraInputRef.current?.click()}
                  disabled={isSubmittingForm}
                  className="flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-semibold border border-sky-200 dark:border-sky-500/30 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Tomar Foto
                </button>
              </div>
              <div
                onClick={() => !isSubmittingForm && fileInputRef.current?.click()}
                className="w-full h-32 rounded-xl bg-slate-50 dark:bg-slate-900/50 border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-colors overflow-hidden"
              >
                {previewUrl ? (
                  previewUrl.startsWith("data:image") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="Escaneo de reposo" className="w-full h-full object-contain p-2" />
                  ) : (
                    <div className="flex flex-col items-center text-blue-600 px-4 text-center">
                      <FileImage className="w-8 h-8 mb-1.5" />
                      <span className="text-xs font-medium truncate max-w-[240px]">{selectedFile?.name}</span>
                      <span className="text-[10px] text-slate-400 mt-0.5">Clic para cambiar</span>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center text-slate-400">
                    <ImageIcon className="w-8 h-8 mb-1.5" />
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Arrastre o seleccione la imagen/PDF del reposo
                    </span>
                    <span className="text-xs opacity-75 mt-0.5">PDF, JPG o PNG</span>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                className="hidden"
                onChange={handleFileChange}
                disabled={isSubmittingForm}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png"
                capture="environment"
                className="hidden"
                onChange={handleFileChange}
                disabled={isSubmittingForm}
              />
            </div>
          </form>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-700 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmittingForm}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="cargar-reposo-manual-form"
            disabled={isSubmittingForm}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-60 cursor-pointer"
          >
            {isSubmittingForm && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmittingForm ? "Guardando..." : "Guardar Reposo Escaneado"}
          </button>
        </div>
      </div>
    </div>
  );
}
