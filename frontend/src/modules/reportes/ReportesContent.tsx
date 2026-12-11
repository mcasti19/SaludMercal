"use client";

import { useState, useEffect, useMemo } from "react";
import { OtrasSedesCard } from "./OtrasSedesCard";
import { RepososAnalyticsSection } from "./RepososAnalyticsSection";
import { useAuthStore } from "@/modules/auth/auth.store";
import {
  apiExportReports,
  apiGetReportSummary,
  downloadBlobAsFile,
  type ApiReportSummary,
} from "@/lib/api";
import { CITA_ESTADO_CONFIG } from "@/lib/constants";
import { CitaEstado } from "@/types";
import {
  BarChart3,
  TrendingUp,
  Activity,
  Loader2,
  FileSpreadsheet,
  FileText,
  Calendar,
  RotateCcw,
} from "lucide-react";

const ESTADOS: CitaEstado[] = ["PENDIENTE", "CONFIRMADA", "EN_ATENCION", "COMPLETADA", "CANCELADA"];

const ESTADO_API_KEY: Record<CitaEstado, string> = {
  PENDIENTE: "pending",
  CONFIRMADA: "confirmed",
  EN_ATENCION: "in_progress",
  COMPLETADA: "completed",
  CANCELADA: "cancelled",
};

const MESES = [
  { value: 1, label: "Enero" },
  { value: 2, label: "Febrero" },
  { value: 3, label: "Marzo" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Septiembre" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" },
];

export function ReportesContent() {
  const role = useAuthStore((s) => s.user?.role);

  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(currentMonth);
  const [summary, setSummary] = useState<ApiReportSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportingFormat, setExportingFormat] = useState<"xlsx" | "pdf" | null>(null);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    for (let y = currentYear + 1; y >= currentYear - 3; y--) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  useEffect(() => {
    if (role === "MEDICO") return;

    let cancelled = false;
    setIsLoading(true);
    setErrorMessage(null);

    apiGetReportSummary({
      year: selectedYear,
      month: selectedMonth,
    })
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage("No se pudieron cargar las estadísticas del período seleccionado.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [role, selectedYear, selectedMonth]);

  const handleExport = async (format: "xlsx" | "pdf") => {
    setExportingFormat(format);
    try {
      const blob = await apiExportReports({
        format,
        year: selectedYear,
        month: selectedMonth,
      });
      const periodTag = selectedMonth
        ? `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`
        : `${selectedYear}`;
      const filename =
        format === "pdf"
          ? `reporte_ejecutivo_mercal_${periodTag}.pdf`
          : `estadisticas_servicio_medico_mercal_${periodTag}.xlsx`;
      downloadBlobAsFile(blob, filename);
    } catch {
      alert("Error al exportar el reporte. Intente nuevamente.");
    } finally {
      setExportingFormat(null);
    }
  };

  const totalCitas = summary?.appointments.total ?? 0;
  const completedKey = ESTADO_API_KEY.COMPLETADA;
  const completadas = summary?.appointments.by_status?.[completedKey] ?? 0;
  const tasaCompletadas = Math.round(summary?.appointments.completion_rate ?? 0);
  const pacientesActivos = summary?.patients.active ?? 0;

  const citasPorEstado = ESTADOS.map((e) => ({
    estado: e,
    count: summary?.appointments.by_status?.[ESTADO_API_KEY[e]] ?? 0,
    config: CITA_ESTADO_CONFIG[e],
  }));

  const citasPorEspecialidad = (summary?.appointments.by_specialty ?? []).map((esp) => ({
    nombre: esp.name,
    count: esp.total,
  }));

  const citasPorMedico = (summary?.appointments.by_doctor ?? []).map((doc) => ({
    nombre: `Dr. ${doc.first_name} ${doc.last_name}`,
    count: doc.total,
  }));

  const maxEsp = Math.max(...citasPorEspecialidad.map((e) => e.count), 1);
  const maxMed = Math.max(...citasPorMedico.map((m) => m.count), 1);

  const selectedMonthLabel =
    selectedMonth !== null
      ? MESES.find((m) => m.value === selectedMonth)?.label ?? ""
      : "Todos los meses";
  const isCurrentPeriod = selectedYear === currentYear && selectedMonth === currentMonth;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-slate-900 dark:text-white text-2xl font-bold">Reportes y Estadísticas</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Control estadístico por mes y año — {selectedMonthLabel} {selectedYear}
            {summary?.range ? ` (${summary.range.from} al ${summary.range.to})` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isLoading && (
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-500/20">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Actualizando...</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => handleExport("xlsx")}
            disabled={exportingFormat !== null}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {exportingFormat === "xlsx" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span>Exportar Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            disabled={exportingFormat !== null}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {exportingFormat === "pdf" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            <span>Reporte Ejecutivo (PDF)</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros: Mes y Año */}
      <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200 text-xs font-semibold uppercase tracking-wider">
          <Calendar className="w-4 h-4 text-blue-500 shrink-0" />
          <span>Período de Control</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="reportes-mes-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Mes:
            </label>
            <select
              id="reportes-mes-select"
              aria-label="Mes"
              value={selectedMonth === null ? "" : String(selectedMonth)}
              onChange={(e) => setSelectedMonth(e.target.value ? Number(e.target.value) : null)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="">Todos los meses (Año completo)</option>
              {MESES.map((mes) => (
                <option key={mes.value} value={mes.value}>
                  {mes.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="reportes-anio-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Año:
            </label>
            <select
              id="reportes-anio-select"
              aria-label="Año"
              value={String(selectedYear)}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-blue-500/30"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {!isCurrentPeriod && (
            <button
              type="button"
              onClick={() => {
                setSelectedYear(currentYear);
                setSelectedMonth(currentMonth);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-medium border border-sky-200 dark:border-sky-500/20 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mes actual</span>
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-sm">
          {errorMessage}
        </div>
      )}

      {/* KPI Cards de Citas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Citas", value: totalCitas, icon: BarChart3, color: "text-blue-400", bg: "bg-blue-500/10" },
          { label: "Completadas", value: completadas, icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-500/10" },
          { label: "Tasa de Atención", value: `${tasaCompletadas}%`, icon: Activity, color: "text-cyan-400", bg: "bg-cyan-500/10" },
          { label: "Pacientes Activos", value: pacientesActivos, icon: Activity, color: "text-violet-400", bg: "bg-violet-500/10" },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
            <div className={`w-10 h-10 rounded-xl ${kpi.bg} flex items-center justify-center mb-3`}>
              <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
            </div>
            <p className="text-slate-900 dark:text-white text-2xl font-bold tabular-nums">{kpi.value}</p>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">{kpi.label}</p>
          </div>
        ))}
      </div>

      <OtrasSedesCard data={summary?.appointments.from_other_sedes ?? null} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Distribución por estado */}
        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
          <h2 className="text-slate-900 dark:text-white font-semibold text-sm mb-4">Distribución por Estado</h2>
          <div className="space-y-3">
            {citasPorEstado.map(({ estado, count, config }) => {
              const pct = totalCitas > 0 ? Math.round((count / totalCitas) * 100) : 0;
              return (
                <div key={estado}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={config.color}>{config.label}</span>
                    <span className="text-slate-500 dark:text-slate-400">{count} citas ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${estado === "COMPLETADA" ? "bg-emerald-500" :
                          estado === "PENDIENTE" ? "bg-amber-500" :
                            estado === "CONFIRMADA" ? "bg-blue-500" :
                              estado === "EN_ATENCION" ? "bg-violet-500" : "bg-red-500"
                        }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Citas por Especialidad */}
        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
          <h2 className="text-slate-900 dark:text-white font-semibold text-sm mb-4">Citas por Especialidad</h2>
          {citasPorEspecialidad.length === 0 ? (
            <p className="text-slate-500 text-sm">No hay datos disponibles en el período seleccionado</p>
          ) : (
            <div className="space-y-3">
              {citasPorEspecialidad.map(({ nombre, count }) => {
                const pct = Math.round((count / maxEsp) * 100);
                return (
                  <div key={nombre}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-600 dark:text-slate-300 truncate max-w-[70%]">{nombre}</span>
                      <span className="text-slate-500 dark:text-slate-400">{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top médicos */}
      <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
        <h2 className="text-slate-900 dark:text-white font-semibold text-sm mb-4">Médicos con más Citas Atendidas</h2>
        {citasPorMedico.length === 0 ? (
          <p className="text-slate-500 text-sm">No hay datos disponibles en el período seleccionado</p>
        ) : (
          <div className="space-y-3">
            {citasPorMedico.map(({ nombre, count }) => {
              const pct = Math.round((count / maxMed) * 100);
              return (
                <div key={nombre} className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500 dark:text-blue-300 text-xs font-bold shrink-0">
                    {nombre.split(" ").slice(1).map((n) => n[0]).join("").slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-slate-600 dark:text-slate-300 text-xs font-medium truncate">{nombre}</p>
                      <span className="text-slate-500 dark:text-slate-400 text-xs shrink-0 ml-2">{count} citas</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Métricas y Gráficas de Reposos */}
      <RepososAnalyticsSection
        medicalLeaves={summary?.medical_leaves}
        selectedYear={selectedYear}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
      />
    </div>
  );
}
