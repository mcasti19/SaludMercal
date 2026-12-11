"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  apiCreatePatientFromDirectory,
  apiLookupEmployee,
  type DirectoryLookupResult,
} from "@/lib/api";
import { mapApiPatient } from "@/modules/pacientes/pacientes.store";
import type { Paciente } from "@/types";
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Loader2,
  Search,
  UserPlus,
} from "lucide-react";
import { useState } from "react";

interface Props {
  onClose: () => void;
  /** Expediente creado (o ya existente): se abre para completar la ficha médica. */
  onOpenPaciente: (paciente: Paciente) => void;
  /** Excepción: alta manual de alguien que no está en la nómina (solo administradores). */
  onManual?: () => void;
}

/** Paso previo a «Nuevo Paciente»: todo paciente es empleado, así que se busca en la nómina corporativa por cédula. */
export function BuscarEmpleadoModal({
  onClose,
  onOpenPaciente,
  onManual,
}: Props) {
  const [cedula, setCedula] = useState("");
  const [result, setResult] = useState<DirectoryLookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await apiLookupEmployee(cedula.trim()));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo consultar la nómina.",
      );
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      onOpenPaciente(
        mapApiPatient(await apiCreatePatientFromDirectory(cedula.trim())),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear el expediente.",
      );
      setBusy(false);
    }
  };

  const employee = result?.employee;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-0 overflow-hidden sm:max-w-lg gap-0">
        <DialogHeader className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-sky-50/70 dark:bg-slate-950/60 text-left">
          <div className="flex items-center gap-3 pr-6">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-slate-900 dark:text-white text-base font-bold">
                Buscar empleado por cédula
              </DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                Los datos de identidad y sede provienen de la nómina
                corporativa.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <form
            className="flex gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <input
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="Ej. V-12345678"
              autoFocus
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 transition-all"
            />
            <button
              type="submit"
              disabled={busy || cedula.trim().length < 6}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer shrink-0"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              Buscar
            </button>
          </form>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-3 text-sm">
              {employee && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {employee.first_name} {employee.last_name}
                    </p>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                      {employee.national_id}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {[employee.job_title, employee.department]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-sky-500" />
                    Sede:{" "}
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {employee.sede ?? "—"}
                    </span>
                  </p>
                  {!employee.is_active && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-2.5 py-1.5 rounded-lg">
                      <AlertTriangle className="w-4 h-4 shrink-0" /> Empleado
                      egresado / inactivo en la nómina
                    </p>
                  )}
                </div>
              )}

              {result.status === "available" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void create()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Crear expediente
                </button>
              )}

              {result.status === "has_record" && result.patient && (
                <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-white">
                      {result.patient.first_name} {result.patient.last_name}
                    </strong>{" "}
                    ya posee un expediente clínico abierto.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPaciente(mapApiPatient(result.patient!))
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all cursor-pointer"
                  >
                    Abrir expediente
                  </button>
                </div>
              )}

              {(result.status === "other_sede" ||
                result.status === "sede_not_mapped") && (
                <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-2.5 rounded-xl">
                  {result.message}
                  {result.origin_sede ? ` (Sede: ${result.origin_sede})` : ""}
                </p>
              )}
            </div>
          )}

          {onManual && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={onManual}
                className="text-xs text-slate-500 hover:text-sky-700 dark:hover:text-sky-400 underline cursor-pointer"
              >
                No figura en la nómina: registrar manualmente (excepción)
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
