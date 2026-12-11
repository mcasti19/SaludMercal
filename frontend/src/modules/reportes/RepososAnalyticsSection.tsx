"use client";

import { useState } from "react";
import type { ApiLeaveBreakdownItem, ApiReportSummary } from "@/lib/api";
import { Building2, CalendarDays, Clock, FileCheck2, Stethoscope, TrendingUp } from "lucide-react";

interface RepososAnalyticsSectionProps {
  medicalLeaves?: ApiReportSummary["medical_leaves"];
  selectedYear: number;
  selectedMonth: number | null;
  onSelectMonth: (month: number | null) => void;
}

type ChartMetricMode = "count" | "days";

function HorizontalBarChart({
  title,
  subtitle,
  icon: Icon,
  iconBg,
  iconColor,
  barGradient,
  items,
  metricMode,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  barGradient: string;
  items: ApiLeaveBreakdownItem[];
  metricMode: ChartMetricMode;
  emptyLabel: string;
}) {
  const getValue = (item: ApiLeaveBreakdownItem) =>
    metricMode === "count" ? item.total_leaves : item.total_days;

  const totalMetric = items.reduce((sum, item) => sum + getValue(item), 0);
  const maxMetric = Math.max(...items.map(getValue), 1);

  return (
    <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
          <div>
            <h3 className="text-slate-900 dark:text-white font-semibold text-sm">{title}</h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs">{subtitle}</p>
          </div>
        </div>
        {items.length > 0 && (
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-full shrink-0 tabular-nums">
            {totalMetric} {metricMode === "count" ? "reposos" : "días"}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-center">
          <p className="text-slate-500 dark:text-slate-400 text-sm">{emptyLabel}</p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {items.map((item) => {
            const val = getValue(item);
            const widthPct = Math.max(Math.round((val / maxMetric) * 100), val > 0 ? 4 : 0);
            const sharePct = totalMetric > 0 ? Math.round((val / totalMetric) * 100) : 0;

            return (
              <div key={`${item.id ?? "none"}-${item.name}`}>
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span
                    className="font-medium text-slate-700 dark:text-slate-200 truncate"
                    title={item.name}
                  >
                    {item.name}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                    <strong className="text-slate-800 dark:text-white">
                      {item.total_leaves}
                    </strong>{" "}
                    {item.total_leaves === 1 ? "reposo" : "reposos"} · {item.total_days}{" "}
                    {item.total_days === 1 ? "día" : "días"} ({sharePct}%)
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700/80 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barGradient} transition-all duration-500`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Medical leave metrics and interactive charts broken down by area, specialty, and month.
 */
export function RepososAnalyticsSection({
  medicalLeaves,
  selectedYear,
  selectedMonth,
  onSelectMonth,
}: RepososAnalyticsSectionProps) {
  const [metricMode, setMetricMode] = useState<ChartMetricMode>("count");

  const approvedCount = medicalLeaves?.approved_in_range ?? 0;
  const approvedDays = medicalLeaves?.approved_days_in_range ?? 0;
  const pendingInRange = medicalLeaves?.pending_in_range ?? medicalLeaves?.pending ?? 0;
  const byArea = medicalLeaves?.by_area ?? [];
  const bySpecialty = medicalLeaves?.by_specialty ?? [];
  const byMonth = medicalLeaves?.by_month ?? [];

  const topArea = byArea[0];
  const monthlyValues = byMonth.map((m) => (metricMode === "count" ? m.total_leaves : m.total_days));
  const maxMonthly = Math.max(...monthlyValues, 1);

  return (
    <section aria-label="Métricas y Gráficas de Reposos" className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-slate-900 dark:text-white text-lg font-bold">
            Métricas y Gráficas de Reposos Médicos
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
            Distribución de reposos convalidados por área, especialidad y comportamiento mensual ({selectedYear})
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 self-start">
          <button
            type="button"
            onClick={() => setMetricMode("count")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              metricMode === "count"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Por Cantidad
          </button>
          <button
            type="button"
            onClick={() => setMetricMode("days")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              metricMode === "days"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Por Días
          </button>
        </div>
      </div>

      {/* KPI Cards de Reposos */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-2.5">
            <FileCheck2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-slate-900 dark:text-white text-2xl font-bold tabular-nums">{approvedCount}</p>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Reposos Aprobados</p>
        </div>

        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4">
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 flex items-center justify-center mb-2.5">
            <CalendarDays className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-slate-900 dark:text-white text-2xl font-bold tabular-nums">{approvedDays}</p>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Días de Ausentismo</p>
        </div>

        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center mb-2.5">
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-slate-900 dark:text-white text-2xl font-bold tabular-nums">{pendingInRange}</p>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Pendientes en Período</p>
        </div>

        <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4">
          <div className="w-9 h-9 rounded-xl bg-violet-500/10 flex items-center justify-center mb-2.5">
            <Building2 className="w-4 h-4 text-violet-500" />
          </div>
          <p className="text-slate-900 dark:text-white text-sm font-bold truncate" title={topArea?.name ?? "Sin datos"}>
            {topArea ? topArea.name : "Sin datos"}
          </p>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-1 tabular-nums">
            {topArea
              ? `Área con más reposos (${topArea.total_leaves} · ${topArea.total_days} días)`
              : "Área con mayor incidencia"}
          </p>
        </div>
      </div>

      {/* Gráfica Mensual de Reposos */}
      <div className="bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <h3 className="text-slate-900 dark:text-white font-semibold text-sm">
                Gráfica Mensual de Reposos ({selectedYear})
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-xs">
                Haz clic en una barra mensual para filtrar o volver a ver todo el año
              </p>
            </div>
          </div>
          {selectedMonth !== null && (
            <button
              type="button"
              onClick={() => onSelectMonth(null)}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline self-start sm:self-auto cursor-pointer"
            >
              Ver los 12 meses de {selectedYear}
            </button>
          )}
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2.5 items-end pt-2">
          {byMonth.map((point) => {
            const val = metricMode === "count" ? point.total_leaves : point.total_days;
            const heightPct = val > 0 ? Math.max(Math.round((val / maxMonthly) * 100), 10) : 4;
            const isSelected = selectedMonth === point.month;
            const isDimmed = selectedMonth !== null && !isSelected;

            return (
              <button
                key={point.month}
                type="button"
                onClick={() => onSelectMonth(isSelected ? null : point.month)}
                title={`${point.label} ${selectedYear}: ${point.total_leaves} reposos (${point.total_days} días)`}
                className={`group flex flex-col items-center gap-1.5 cursor-pointer focus:outline-none ${
                  isDimmed ? "opacity-45 hover:opacity-85" : "opacity-100"
                } transition-opacity`}
              >
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {val}
                </span>
                <div className="w-full h-32 rounded-xl bg-slate-100 dark:bg-slate-900/80 flex items-end p-1 overflow-hidden">
                  <div
                    className={`w-full rounded-lg transition-all duration-500 ${
                      isSelected
                        ? "bg-gradient-to-t from-blue-600 to-cyan-400 shadow-sm"
                        : val > 0
                          ? "bg-gradient-to-t from-sky-500 to-indigo-400 group-hover:from-blue-600 group-hover:to-cyan-400"
                          : "bg-slate-200 dark:bg-slate-800"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    isSelected
                      ? "text-blue-600 dark:text-blue-400 font-bold"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {point.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gráficas por Área y por Especialidad */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <HorizontalBarChart
          title="Reposos por Área / Departamento"
          subtitle="Incidencia según la unidad organizativa del empleado"
          icon={Building2}
          iconBg="bg-violet-500/10"
          iconColor="text-violet-500"
          barGradient="bg-gradient-to-r from-violet-500 to-indigo-500"
          items={byArea}
          metricMode={metricMode}
          emptyLabel="No hay reposos aprobados por área en este período."
        />

        <HorizontalBarChart
          title="Reposos por Especialidad Médica"
          subtitle="Origen clínico de la consulta o atención externa"
          icon={Stethoscope}
          iconBg="bg-emerald-500/10"
          iconColor="text-emerald-500"
          barGradient="bg-gradient-to-r from-emerald-500 to-teal-500"
          items={bySpecialty}
          metricMode={metricMode}
          emptyLabel="No hay reposos aprobados por especialidad en este período."
        />
      </div>
    </section>
  );
}
