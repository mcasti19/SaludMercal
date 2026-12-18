"use client";

import { PageTitle } from "@/components/shared/PageTitle";
import {
  ApiAuditLog,
  ApiCatalogItem,
  AuditLogFilters,
  AuditLogPaginationMeta,
  AuditLogSummary,
  apiGetAuditLogSummary,
  apiGetAuditLogs,
  apiGetLocations,
} from "@/lib/api";
import { useAuthStore } from "@/modules/auth/auth.store";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileEdit,
  FilterX,
  LogIn,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  AUDIT_CATEGORIES,
  AuditCategoryKey,
  ENTITY_LABELS,
  EVENT_META,
  formatAuditDateTime,
  getEntityLabel,
  getEventMeta,
  summarizeAuditEntry,
} from "./audit.constants";
import { AuditDetailModal } from "./AuditDetailModal";

const DEFAULT_META: AuditLogPaginationMeta = {
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
};

const DEFAULT_SUMMARY: AuditLogSummary = {
  total: 0,
  logins: 0,
  failed_logins: 0,
  changes: 0,
  approvals_rejections: 0,
};

export function AuditoriaContent() {
  const currentUser = useAuthStore((s) => s.user);
  const canFilterByLocation =
    currentUser?.role === "SUPERADMIN" ||
    currentUser?.role === "SEGURIDAD_LOGICA" ||
    currentUser?.role === "DESARROLLADOR";

  const [logs, setLogs] = useState<ApiAuditLog[]>([]);
  const [meta, setMeta] = useState<AuditLogPaginationMeta>(DEFAULT_META);
  const [summary, setSummary] = useState<AuditLogSummary>(DEFAULT_SUMMARY);
  const [locations, setLocations] = useState<ApiCatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<ApiAuditLog | null>(null);

  // Filters
  const [category, setCategory] = useState<AuditCategoryKey>("all");
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!canFilterByLocation) return;
    apiGetLocations()
      .then(setLocations)
      .catch(() => setLocations([]));
  }, [canFilterByLocation]);

  const activeEventQuery =
    eventFilter ||
    AUDIT_CATEGORIES.find((c) => c.key === category)?.events ||
    undefined;

  const loadAuditData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const commonFilters: Omit<AuditLogFilters, "page" | "per_page" | "event"> =
      {
        search: search.trim() || undefined,
        auditable_type: entityFilter || undefined,
        location_id: locationFilter ? Number(locationFilter) : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      };

    try {
      const [logsRes, summaryRes] = await Promise.all([
        apiGetAuditLogs({
          ...commonFilters,
          event: activeEventQuery,
          page,
          per_page: 25,
        }),
        apiGetAuditLogSummary(commonFilters),
      ]);

      setLogs(logsRes.data);
      setMeta(logsRes.meta ?? DEFAULT_META);
      setSummary(summaryRes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar la bitácora de auditoría.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    search,
    entityFilter,
    locationFilter,
    dateFrom,
    dateTo,
    activeEventQuery,
    page,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAuditData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadAuditData]);

  const handleCategoryChange = (next: AuditCategoryKey) => {
    setCategory(next);
    setEventFilter("");
    setPage(1);
  };

  const handleClearFilters = () => {
    setCategory("all");
    setSearch("");
    setEventFilter("");
    setEntityFilter("");
    setLocationFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const hasActiveFilters =
    category !== "all" ||
    search !== "" ||
    eventFilter !== "" ||
    entityFilter !== "" ||
    locationFilter !== "" ||
    dateFrom !== "" ||
    dateTo !== "";

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageTitle
          title="Auditoría del Sistema"
          subtitle="Trazabilidad de inicios de sesión, registros, modificaciones, aprobaciones y rechazos."
          icon={ScrollText}
        />
        <button
          type="button"
          onClick={() => void loadAuditData()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
          />
          Actualizar
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total de Eventos
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.total.toLocaleString("es-VE")}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <LogIn className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inicios de Sesión
            </p>
            <div className="flex items-baseline gap-2">
              <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {summary.logins.toLocaleString("es-VE")}
              </p>
              {summary.failed_logins > 0 && (
                <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-0.5">
                  <ShieldAlert className="w-3 h-3" />
                  {summary.failed_logins} fallidos
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Registros y Cambios
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.changes.toLocaleString("es-VE")}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aprobaciones y Rechazos
            </p>
            <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
              {summary.approvals_rejections.toLocaleString("es-VE")}
            </p>
          </div>
        </div>
      </div>

      {/* Category Tabs + Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {AUDIT_CATEGORIES.map((cat) => {
              const active = category === cat.key && eventFilter === "";
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => handleCategoryChange(cat.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <FilterX className="w-3.5 h-3.5" />
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por usuario, correo, IP o ID..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar por evento"
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">Todos los eventos</option>
            {Object.entries(EVENT_META).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>

          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filtrar por módulo"
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="">Todos los módulos</option>
            {Object.entries(ENTITY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Fecha desde"
            title="Fecha desde"
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Fecha hasta"
            title="Fecha hasta"
            className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        {canFilterByLocation && locations.length > 0 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor="audit-location-filter"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Sede:
            </label>
            <select
              id="audit-location-filter"
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="">Todas las sedes</option>
              {locations.map((loc) => (
                <option key={loc.id} value={String(loc.id)}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Audit Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Fecha y Hora
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Usuario
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Evento
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Módulo / Registro
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Detalle
                </th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Sede / IP
                </th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">
                  Acción
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    Cargando registros de auditoría...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    No se encontraron eventos de auditoría con los filtros
                    seleccionados.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const { date, time } = formatAuditDateTime(log.created_at);
                  const eventMeta = getEventMeta(log.event);

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {date}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {time}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {log.user ? log.user.name : "Sistema / Anónimo"}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {log.user
                            ? `@${log.user.username} · ${log.user.role}`
                            : "Sin sesión"}
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${eventMeta.color}`}
                        >
                          {eventMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {getEntityLabel(log.auditable_type)}
                        </span>
                        <span className="ml-1 text-slate-400 tabular-nums">
                          #{log.auditable_id}
                        </span>
                      </td>

                      <td className="px-4 py-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                        {summarizeAuditEntry(log)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-slate-700 dark:text-slate-300">
                          {log.location?.name ?? "—"}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {log.ip_address ?? "—"}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Mostrando página{" "}
            <strong className="text-slate-900 dark:text-white">
              {meta.current_page}
            </strong>{" "}
            de{" "}
            <strong className="text-slate-900 dark:text-white">
              {meta.last_page}
            </strong>{" "}
            ({meta.total.toLocaleString("es-VE")} registros)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.current_page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>
            <button
              type="button"
              disabled={meta.current_page >= meta.last_page || isLoading}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              Siguiente
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <AuditDetailModal
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
