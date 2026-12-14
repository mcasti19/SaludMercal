"use client";

import { AlertCircle, Stethoscope, X } from "lucide-react";
import { useState } from "react";
import { useMedicosStore } from "./medicos.store";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function NuevaEspecialidadModal({ open, onClose }: Props) {
  const { addEspecialidad } = useMedicosStore();
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [requiereCita, setRequiereCita] = useState(true);
  const [requiereReferencia, setRequiereReferencia] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setNombre("");
    setDescripcion("");
    setRequiereCita(true);
    setRequiereReferencia(true);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      setError("El nombre de la especialidad es obligatorio.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    const ok = await addEspecialidad({
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || undefined,
      requiereCita,
      requiereReferencia,
    });
    setIsSubmitting(false);

    if (ok) {
      handleClose();
    } else {
      setError(
        useMedicosStore.getState().error ??
          "No se pudo crear la especialidad.",
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 dark:bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-slate-900 dark:text-white font-semibold text-base">
                Nueva Especialidad
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-xs">
                Se añadirá al catálogo para asignarla a médicos
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Nombre de la Especialidad <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Cardiología, Odontología, Traumatología"
              required
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Descripción
            </label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={2}
              placeholder="Descripción breve de la atención que ofrece"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-blue-500/80 focus:ring-2 focus:ring-blue-500/20 resize-none"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={requiereCita}
                onChange={(e) => setRequiereCita(e.target.checked)}
                className="mt-0.5 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <span className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Requiere cita previa</strong> (desmarcar solo para
                atención por orden de llegada)
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={requiereReferencia}
                onChange={(e) => setRequiereReferencia(e.target.checked)}
                className="mt-0.5 rounded-md border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <span className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Requiere referencia médica</strong> de Medicina General
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white text-sm font-semibold shadow-lg shadow-blue-500/20 disabled:opacity-50"
            >
              {isSubmitting ? "Guardando..." : "Crear Especialidad"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
