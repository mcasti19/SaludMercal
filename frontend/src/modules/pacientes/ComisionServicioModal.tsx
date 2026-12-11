"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  apiRegisterServiceCommission,
  type ApiServiceCommission,
} from "@/lib/api";
import { AlertCircle, CheckCircle2, Loader2, Plane } from "lucide-react";
import { useState } from "react";

interface Props {
  onClose: () => void;
  onRegistered: () => void;
}

/** Reception of the destination sede registers an employee of another sede on service commission. */
export function ComisionServicioModal({ onClose, onRegistered }: Props) {
  const [cedula, setCedula] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ApiServiceCommission | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const commission = await apiRegisterServiceCommission({
        national_id: cedula.trim(),
        reason: reason.trim() || undefined,
      });
      setDone(commission);
      onRegistered();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar la comisión.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-0 overflow-hidden sm:max-w-lg gap-0">
        <DialogHeader className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-sky-50/70 dark:bg-slate-950/60 text-left">
          <div className="flex items-center gap-3 pr-6">
            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Plane className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-slate-900 dark:text-white text-base font-bold">
                Comisión de servicio
              </DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                Permite atender en esta sede a un trabajador de otra sede
                manteniendo su sede de origen.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6">
          {done ? (
            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {done.patient.first_name} {done.patient.last_name} (
                    {done.patient.national_id}) quedó registrado en comisión.
                  </p>
                  <p className="text-xs mt-1 text-emerald-600 dark:text-emerald-400">
                    Sede de origen: {done.origin_location.name ?? "—"}
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 uppercase tracking-wider">
                  Cédula del trabajador *
                </label>
                <input
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="V-12345678"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 uppercase tracking-wider">
                  Motivo de la comisión (opcional)
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="Detalle de la comisión de servicio..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 transition-all resize-none"
                />
              </div>
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy || cedula.trim().length < 6}
                  onClick={() => void submit()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Registrar comisión
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
