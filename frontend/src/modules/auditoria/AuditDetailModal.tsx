"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiAuditLog } from "@/lib/api";
import { Calendar, Clock, Globe, MapPin, Shield, User } from "lucide-react";
import {
  FIELD_LABELS,
  formatAuditDateTime,
  formatAuditValue,
  getEntityLabel,
  getEventMeta,
} from "./audit.constants";

interface AuditDetailModalProps {
  log: ApiAuditLog | null;
  onClose: () => void;
}

export function AuditDetailModal({ log, onClose }: AuditDetailModalProps) {
  if (!log) return null;

  const eventMeta = getEventMeta(log.event);
  const { date, time } = formatAuditDateTime(log.created_at);
  const oldValues = log.old_values ?? {};
  const newValues = log.new_values ?? {};
  const allKeys = Array.from(
    new Set([...Object.keys(oldValues), ...Object.keys(newValues)]),
  );

  return (
    <Dialog open={log !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DialogHeader>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${eventMeta.color}`}
            >
              {eventMeta.label}
            </span>
            <DialogTitle className="text-slate-900 dark:text-white text-base">
              {getEntityLabel(log.auditable_type)} #{log.auditable_id}
            </DialogTitle>
          </div>
          <DialogDescription className="text-slate-500 dark:text-slate-400 text-xs">
            Registro de auditoría #{log.id}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs">
          <div className="flex items-start gap-2.5">
            <User className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-400 dark:text-slate-500">Usuario</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                {log.user ? log.user.name : "Sistema / No autenticado"}
              </p>
              {log.user && (
                <p className="text-slate-500 dark:text-slate-400">
                  @{log.user.username} · {log.user.role}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-400 dark:text-slate-500">Fecha y Hora</p>
              <p className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                {date}
              </p>
              <p className="text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" /> {time}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-400 dark:text-slate-500">Sede</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                {log.location?.name ?? "Nivel Nacional / Sin sede"}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Globe className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-slate-400 dark:text-slate-500">Dirección IP</p>
              <p className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {log.ip_address ?? "No registrada"}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5 text-blue-500" />
            Detalle de Valores
          </div>

          {allKeys.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Este evento no contiene cambios de atributos registrados.
            </p>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600 dark:text-slate-400">
                      Campo
                    </th>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600 dark:text-slate-400">
                      Valor Anterior
                    </th>
                    <th className="text-left px-3 py-2 font-semibold text-slate-600 dark:text-slate-400">
                      Valor Nuevo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {allKeys.map((key) => {
                    const hasOld = key in oldValues;
                    const hasNew = key in newValues;
                    return (
                      <tr
                        key={key}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {FIELD_LABELS[key] ?? key}
                        </td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400 break-all">
                          {hasOld ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300">
                              {formatAuditValue(oldValues[key])}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100 break-all">
                          {hasNew ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                              {formatAuditValue(newValues[key])}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
