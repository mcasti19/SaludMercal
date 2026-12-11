<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalLeaveStatus;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\User;
use App\Services\XlsxReportWriter;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Aggregated figures for the dashboard and reports screens.
 */
class ReportController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        $this->authorizeReports($request->user());

        [$from, $to, $selectedYear, $selectedMonth] = $this->resolvePeriod($request);

        $range = fn () => $this->attendedAppointments($request->user())
            ->whereDate('scheduled_date', '>=', $from)
            ->whereDate('scheduled_date', '<=', $to);

        $byStatus = $range()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');
        $total = (int) $byStatus->sum();
        $completed = (int) ($byStatus[AppointmentStatus::Completed->value] ?? 0);

        $leaveMetrics = $this->buildMedicalLeaveMetrics($request->user(), $from, $to, $selectedYear);

        return response()->json(['data' => [
            'range' => [
                'from' => $from,
                'to' => $to,
                'year' => $selectedYear,
                'month' => $selectedMonth,
            ],
            'appointments' => [
                'total' => $total,
                'completion_rate' => $total > 0 ? round($completed / $total * 100, 1) : 0.0,
                'by_status' => collect(AppointmentStatus::values())->mapWithKeys(fn ($s) => [$s => (int) ($byStatus[$s] ?? 0)]),
                'today' => $this->attendedAppointments($request->user())->whereDate('scheduled_date', now()->toDateString())->count(),
                'by_specialty' => $range()
                    ->join('specialties', 'specialties.id', '=', 'appointments.specialty_id')
                    ->selectRaw('specialties.id, specialties.name, COUNT(*) as total')
                    ->groupBy('specialties.id', 'specialties.name')->orderByDesc('total')->get(),
                'by_doctor' => $range()
                    ->join('doctors', 'doctors.id', '=', 'appointments.doctor_id')
                    ->selectRaw('doctors.id, doctors.first_name, doctors.last_name, COUNT(*) as total')
                    ->groupBy('doctors.id', 'doctors.first_name', 'doctors.last_name')->orderByDesc('total')->get(),
                'from_other_sedes' => $this->fromOtherSedes($range()),
            ],
            'patients' => ['total' => $this->ownPatients($request->user())->count(), 'active' => $this->ownPatients($request->user())->where('is_active', true)->count()],
            'medical_leaves' => $leaveMetrics,
        ]]);
    }

    /**
     * Resolves date bounds from explicit `year`/`month` filters or `date_from`/`date_to`.
     * Defaults to the current calendar month when no period filters are provided.
     *
     * @return array{0: string, 1: string, 2: int, 3: int|null}
     */
    private function resolvePeriod(Request $request): array
    {
        $filters = $request->validate([
            'format' => ['nullable', 'in:xlsx,csv,pdf'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'year' => ['nullable', 'integer', 'min:2000', 'max:2100'],
            'month' => ['nullable', 'integer', 'between:1,12'],
        ]);

        if (isset($filters['year']) || isset($filters['month'])) {
            $year = (int) ($filters['year'] ?? now()->year);
            $month = isset($filters['month']) ? (int) $filters['month'] : null;

            if ($month !== null) {
                $start = CarbonImmutable::create($year, $month, 1)->startOfMonth();

                return [$start->toDateString(), $start->endOfMonth()->toDateString(), $year, $month];
            }

            $start = CarbonImmutable::create($year, 1, 1)->startOfYear();

            return [$start->toDateString(), $start->endOfYear()->toDateString(), $year, null];
        }

        $from = $filters['date_from'] ?? now()->startOfMonth()->toDateString();
        $to = $filters['date_to'] ?? now()->endOfMonth()->toDateString();
        $parsedFrom = CarbonImmutable::parse($from);

        return [$from, $to, $parsedFrom->year, null];
    }

    /** @return array<string, mixed> */
    private function buildMedicalLeaveMetrics(User $user, string $from, string $to, int $year): array
    {
        $leavesBase = fn () => MedicalLeave::query()->visibleTo($user);
        $leavesInRange = fn () => $leavesBase()
            ->whereDate('medical_leaves.start_date', '>=', $from)
            ->whereDate('medical_leaves.start_date', '<=', $to);

        $byStatus = $leavesInRange()
            ->selectRaw('medical_leaves.status, COUNT(*) as total')
            ->groupBy('medical_leaves.status')
            ->pluck('total', 'status');

        $approvedLeaves = (int) ($byStatus[MedicalLeaveStatus::Approved->value] ?? 0);
        $pendingInRange = (int) ($byStatus[MedicalLeaveStatus::Pending->value] ?? 0);
        $rejectedInRange = (int) ($byStatus[MedicalLeaveStatus::Rejected->value] ?? 0);

        $approvedDays = (int) $leavesInRange()
            ->where('medical_leaves.status', MedicalLeaveStatus::Approved)
            ->sum('medical_leaves.days');

        $byArea = $this->aggregateLeavesByArea($user, $from, $to);
        $bySpecialty = $this->aggregateLeavesBySpecialty($user, $from, $to);
        $byMonth = $this->aggregateLeavesByMonth($user, $year);

        return [
            'pending' => $leavesBase()->where('medical_leaves.status', MedicalLeaveStatus::Pending)->count(),
            'pending_in_range' => $pendingInRange,
            'approved_in_range' => $approvedLeaves,
            'rejected_in_range' => $rejectedInRange,
            'total_in_range' => (int) $byStatus->sum(),
            'approved_days_in_range' => $approvedDays,
            'by_area' => $byArea,
            'by_specialty' => $bySpecialty,
            'by_month' => $byMonth,
        ];
    }

    private function aggregateLeavesByArea(User $user, string $from, string $to): Collection
    {
        return MedicalLeave::query()
            ->visibleTo($user)
            ->where('medical_leaves.status', MedicalLeaveStatus::Approved)
            ->whereDate('medical_leaves.start_date', '>=', $from)
            ->whereDate('medical_leaves.start_date', '<=', $to)
            ->join('patients', 'patients.id', '=', 'medical_leaves.patient_id')
            ->leftJoin('departments', 'departments.id', '=', 'patients.department_id')
            ->selectRaw("departments.id as id, COALESCE(departments.name, 'Sin Área / Departamento') as name, COUNT(medical_leaves.id) as total_leaves, COALESCE(SUM(medical_leaves.days), 0) as total_days")
            ->groupBy('departments.id', 'departments.name')
            ->orderByDesc('total_leaves')
            ->orderByDesc('total_days')
            ->get()
            ->map(fn ($row) => [
                'id' => $row->id !== null ? (int) $row->id : null,
                'name' => (string) $row->name,
                'total_leaves' => (int) $row->total_leaves,
                'total_days' => (int) $row->total_days,
            ])
            ->values();
    }

    private function aggregateLeavesBySpecialty(User $user, string $from, string $to): Collection
    {
        return MedicalLeave::query()
            ->visibleTo($user)
            ->where('medical_leaves.status', MedicalLeaveStatus::Approved)
            ->whereDate('medical_leaves.start_date', '>=', $from)
            ->whereDate('medical_leaves.start_date', '<=', $to)
            ->leftJoin('appointments', 'appointments.id', '=', 'medical_leaves.appointment_id')
            ->leftJoin('doctors', 'doctors.id', '=', DB::raw('COALESCE(medical_leaves.doctor_id, appointments.doctor_id)'))
            ->leftJoin('specialties', 'specialties.id', '=', DB::raw('COALESCE(appointments.specialty_id, doctors.specialty_id)'))
            ->selectRaw("specialties.id as id, COALESCE(specialties.name, 'Médico Externo / Particular') as name, COUNT(medical_leaves.id) as total_leaves, COALESCE(SUM(medical_leaves.days), 0) as total_days")
            ->groupBy('specialties.id', 'specialties.name')
            ->orderByDesc('total_leaves')
            ->orderByDesc('total_days')
            ->get()
            ->map(fn ($row) => [
                'id' => $row->id !== null ? (int) $row->id : null,
                'name' => (string) $row->name,
                'total_leaves' => (int) $row->total_leaves,
                'total_days' => (int) $row->total_days,
            ])
            ->values();
    }

    /** @return list<array{month:int, label:string, total_leaves:int, total_days:int}> */
    private function aggregateLeavesByMonth(User $user, int $year): array
    {
        $monthLabels = [
            1 => 'Ene', 2 => 'Feb', 3 => 'Mar', 4 => 'Abr',
            5 => 'May', 6 => 'Jun', 7 => 'Jul', 8 => 'Ago',
            9 => 'Sep', 10 => 'Oct', 11 => 'Nov', 12 => 'Dic',
        ];

        $buckets = [];
        foreach ($monthLabels as $m => $label) {
            $buckets[$m] = [
                'month' => $m,
                'label' => $label,
                'total_leaves' => 0,
                'total_days' => 0,
            ];
        }

        $rows = MedicalLeave::query()
            ->visibleTo($user)
            ->where('medical_leaves.status', MedicalLeaveStatus::Approved)
            ->whereDate('medical_leaves.start_date', '>=', sprintf('%04d-01-01', $year))
            ->whereDate('medical_leaves.start_date', '<=', sprintf('%04d-12-31', $year))
            ->get(['start_date', 'days']);

        foreach ($rows as $row) {
            $m = (int) $row->start_date->month;
            if (isset($buckets[$m])) {
                $buckets[$m]['total_leaves']++;
                $buckets[$m]['total_days'] += (int) $row->days;
            }
        }

        return array_values($buckets);
    }

    private function authorizeReports(User $user): void
    {
        $allowed = $user->isSupervisoryOrAdmin()
            || ($user->isDeveloper() && $user->hasClinicalAccess());

        abort_unless($allowed, 403);
    }

    /** Appointments attended in the sedes the user can reach (not those their patients had elsewhere). */
    private function attendedAppointments(User $user): Builder
    {
        $ids = $user->accessibleLocationIds();

        return Appointment::query()
            ->visibleTo($user)
            ->when($ids !== null, fn (Builder $q) => $q->whereIn('appointments.location_id', $ids));
    }

    /** Patients belonging to the user's sedes (excludes visiting patients that are only visible through scope). */
    private function ownPatients(User $user): Builder
    {
        $ids = $user->accessibleLocationIds();

        return Patient::query()->when($ids !== null, fn (Builder $q) => $q->whereIn('patients.location_id', $ids));
    }

    /**
     * "Citas atendidas de otras sedes": completed appointments held here for patients of another sede,
     * grouped by the patient's origin sede.
     *
     * @return array{total:int, by_origin:\Illuminate\Support\Collection}
     */
    private function fromOtherSedes(Builder $range): array
    {
        $byOrigin = $range
            ->where('appointments.status', AppointmentStatus::Completed->value)
            ->join('patients', 'patients.id', '=', 'appointments.patient_id')
            ->leftJoin('locations as origin', 'origin.id', '=', 'patients.location_id')
            ->whereRaw('(patients.location_id IS NULL OR patients.location_id <> appointments.location_id)')
            ->selectRaw("origin.id, COALESCE(origin.name, 'Sin sede') as name, COUNT(*) as total")
            ->groupBy('origin.id', 'origin.name')
            ->orderByDesc('total')
            ->get();

        return ['total' => (int) $byOrigin->sum('total'), 'by_origin' => $byOrigin];
    }

    /** Neutralises spreadsheet formula injection (=, +, -, @, tab, CR) in user-provided text. */
    private static function csvCell(?string $value): string
    {
        $value ??= '';

        return $value !== '' && str_contains("=+-@\t\r", $value[0]) ? "'".$value : $value;
    }

    public function export(Request $request, XlsxReportWriter $xlsx): Response|StreamedResponse
    {
        $this->authorizeReports($request->user());

        [$from, $to, $selectedYear] = $this->resolvePeriod($request);
        $format = $request->input('format', 'csv');

        if ($format === 'pdf' || $format === 'xlsx') {
            $stats = $this->buildReportStats($request->user(), $from, $to, $selectedYear);

            if ($format === 'pdf') {
                $pdf = Pdf::loadView('pdf.report_summary', [
                    ...$stats,
                    'generatedAt' => now(),
                ]);

                return response($pdf->output(), 200, [
                    'Content-Type' => 'application/pdf',
                    'Content-Disposition' => "attachment; filename=\"reporte_ejecutivo_{$from}_{$to}.pdf\"",
                ]);
            }

            return $this->exportXlsx($request->user(), $from, $to, $stats, $xlsx);
        }

        // CSV Export
        $filename = "reporte_servicio_medico_mercal_{$from}_{$to}.csv";

        $appointments = $this->attendedAppointments($request->user())
            ->whereDate('scheduled_date', '>=', $from)
            ->whereDate('scheduled_date', '<=', $to)
            ->with(['patient.department', 'doctor', 'specialty'])
            ->orderBy('scheduled_date')
            ->orderBy('start_time')
            ->get();

        $leaves = MedicalLeave::query()
            ->visibleTo($request->user())
            ->whereDate('start_date', '>=', $from)
            ->whereDate('start_date', '<=', $to)
            ->with(['patient.department', 'doctor'])
            ->orderBy('start_date')
            ->get();

        $cell = self::csvCell(...);

        return response()->streamDownload(function () use ($appointments, $leaves, $from, $to, $cell) {
            $handle = fopen('php://output', 'w');
            // Write UTF-8 BOM so Excel opens it with proper encoding
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            $put = fn (array $row) => fputcsv($handle, $row, ',', '"', '');

            $put(['MERCADOS DE ALIMENTOS, C.A. (MERCAL) - REPORTE DE GESTIÓN DE SALUD']);
            $put(["Período: {$from} al {$to}"]);
            $put(['Generado:', now()->toDateTimeString()]);
            $put([]);

            // 1. Citas
            $put(['--- CITAS MÉDICAS ---']);
            $put(['ID', 'Fecha', 'Hora', 'Paciente', 'Cédula', 'Departamento', 'Médico', 'Especialidad', 'Estado', 'Motivo']);

            foreach ($appointments as $a) {
                $put([
                    $a->id,
                    $a->scheduled_date->toDateString(),
                    substr($a->start_time, 0, 5),
                    $cell($a->patient ? "{$a->patient->first_name} {$a->patient->last_name}" : 'N/A'),
                    $cell($a->patient?->national_id ?? 'N/A'),
                    $cell($a->patient?->department?->name ?? 'General'),
                    $cell($a->doctor ? "Dr. {$a->doctor->first_name} {$a->doctor->last_name}" : 'N/A'),
                    $cell($a->specialty?->name ?? 'N/A'),
                    strtoupper($a->status->value),
                    $cell($a->reason),
                ]);
            }

            $put([]);
            // 2. Reposos
            $put(['--- REPOSOS MÉDICOS ---']);
            $put(['ID', 'Empleado', 'Cédula', 'Departamento', 'Tipo', 'Días', 'Fecha Inicio', 'Fecha Fin', 'Estado', 'Diagnóstico']);

            foreach ($leaves as $l) {
                $put([
                    $l->id,
                    $cell($l->patient ? "{$l->patient->first_name} {$l->patient->last_name}" : 'N/A'),
                    $cell($l->patient?->national_id ?? 'N/A'),
                    $cell($l->patient?->department?->name ?? 'General'),
                    strtoupper($l->type->value),
                    $l->days,
                    $l->start_date->toDateString(),
                    $l->end_date->toDateString(),
                    strtoupper($l->status->value),
                    $cell($l->diagnosis),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /** @return array<string, mixed> */
    private function buildReportStats(User $user, string $from, string $to, int $year): array
    {
        $range = fn () => $this->attendedAppointments($user)
            ->whereDate('scheduled_date', '>=', $from)
            ->whereDate('scheduled_date', '<=', $to);

        $byStatus = $range()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');
        $total = (int) $byStatus->sum();
        $completed = (int) ($byStatus[AppointmentStatus::Completed->value] ?? 0);

        $bySpecialty = $range()
            ->join('specialties', 'specialties.id', '=', 'appointments.specialty_id')
            ->selectRaw('specialties.id, specialties.name, COUNT(*) as total')
            ->groupBy('specialties.id', 'specialties.name')
            ->orderByDesc('total')
            ->get();

        $byDoctor = $range()
            ->join('doctors', 'doctors.id', '=', 'appointments.doctor_id')
            ->selectRaw('doctors.id, doctors.first_name, doctors.last_name, COUNT(*) as total')
            ->groupBy('doctors.id', 'doctors.first_name', 'doctors.last_name')
            ->orderByDesc('total')
            ->get();

        $leavesByDept = $this->aggregateLeavesByArea($user, $from, $to)
            ->map(fn (array $row) => (object) $row);
        $leavesBySpecialty = $this->aggregateLeavesBySpecialty($user, $from, $to)
            ->map(fn (array $row) => (object) $row);
        $leavesByMonth = $this->aggregateLeavesByMonth($user, $year);

        return [
            'from' => $from,
            'to' => $to,
            'year' => $year,
            'totalAppointments' => $total,
            'completedAppointments' => $completed,
            'completionRate' => $total > 0 ? round(($completed / $total) * 100, 1) : 0,
            'totalLeavesApproved' => (int) $leavesByDept->sum('total_leaves'),
            'totalLeavesDaysApproved' => (int) $leavesByDept->sum('total_days'),
            'byStatus' => $byStatus,
            'bySpecialty' => $bySpecialty,
            'byDoctor' => $byDoctor,
            'leavesByDept' => $leavesByDept,
            'leavesBySpecialty' => $leavesBySpecialty,
            'leavesByMonth' => $leavesByMonth,
        ];
    }

    /** @param array<string, mixed> $stats */
    private function exportXlsx(User $user, string $from, string $to, array $stats, XlsxReportWriter $xlsx): Response
    {
        $appointments = $this->attendedAppointments($user)
            ->whereDate('scheduled_date', '>=', $from)
            ->whereDate('scheduled_date', '<=', $to)
            ->with(['patient.department', 'doctor', 'specialty'])
            ->orderBy('scheduled_date')
            ->orderBy('start_time')
            ->get();

        $leaves = MedicalLeave::query()
            ->visibleTo($user)
            ->whereDate('start_date', '>=', $from)
            ->whereDate('start_date', '<=', $to)
            ->with(['patient.department', 'doctor'])
            ->orderBy('start_date')
            ->get();

        $summaryRows = [
            ['SERVICIO MEDICO MERCAL C.A. - ESTADÍSTICAS DE GESTIÓN'],
            ['Período', "{$from} al {$to}", 'Generado', now()->toDateTimeString()],
            [],
            ['Indicador', 'Valor'],
            ['Total de Citas en Período', $stats['totalAppointments']],
            ['Citas Completadas', $stats['completedAppointments']],
            ['Tasa de Atención (%)', $stats['completionRate']],
            ['Reposos Aprobados en Período', $stats['totalLeavesApproved']],
            [],
            ['Distribución por Estado', 'Cantidad'],
        ];
        $summaryBold = [0, 3, 9];

        foreach (AppointmentStatus::cases() as $status) {
            $summaryRows[] = [strtoupper($status->value), (int) ($stats['byStatus'][$status->value] ?? 0)];
        }

        $summaryRows[] = [];
        $summaryBold[] = count($summaryRows);
        $summaryRows[] = ['Citas por Especialidad', 'Total'];
        foreach ($stats['bySpecialty'] as $row) {
            $summaryRows[] = [$row->name, (int) $row->total];
        }

        $summaryRows[] = [];
        $summaryBold[] = count($summaryRows);
        $summaryRows[] = ['Citas por Médico', 'Total'];
        foreach ($stats['byDoctor'] as $row) {
            $summaryRows[] = ["Dr. {$row->first_name} {$row->last_name}", (int) $row->total];
        }

        $summaryRows[] = [];
        $summaryBold[] = count($summaryRows);
        $summaryRows[] = ['Reposos Aprobados por Área / Departamento', 'Reposos', 'Días Totales'];
        foreach ($stats['leavesByDept'] as $row) {
            $summaryRows[] = [$row->name, (int) $row->total_leaves, (int) $row->total_days];
        }

        $summaryRows[] = [];
        $summaryBold[] = count($summaryRows);
        $summaryRows[] = ['Reposos Aprobados por Especialidad', 'Reposos', 'Días Totales'];
        foreach ($stats['leavesBySpecialty'] as $row) {
            $summaryRows[] = [$row->name, (int) $row->total_leaves, (int) $row->total_days];
        }

        $summaryRows[] = [];
        $summaryBold[] = count($summaryRows);
        $summaryRows[] = ["Reposos Aprobados por Mes ({$stats['year']})", 'Reposos', 'Días Totales'];
        foreach ($stats['leavesByMonth'] as $row) {
            $summaryRows[] = [$row['label'], (int) $row['total_leaves'], (int) $row['total_days']];
        }

        $appointmentRows = [
            ['ID', 'Fecha', 'Hora', 'Paciente', 'Cédula', 'Departamento', 'Médico', 'Especialidad', 'Estado', 'Motivo'],
        ];
        foreach ($appointments as $a) {
            $appointmentRows[] = [
                $a->id,
                $a->scheduled_date->toDateString(),
                substr($a->start_time, 0, 5),
                $a->patient ? "{$a->patient->first_name} {$a->patient->last_name}" : 'N/A',
                $a->patient?->national_id ?? 'N/A',
                $a->patient?->department?->name ?? 'General',
                $a->doctor ? "Dr. {$a->doctor->first_name} {$a->doctor->last_name}" : 'N/A',
                $a->specialty?->name ?? 'N/A',
                strtoupper($a->status->value),
                $a->reason,
            ];
        }

        $leaveRows = [
            ['ID', 'Empleado', 'Cédula', 'Departamento', 'Tipo', 'Días', 'Fecha Inicio', 'Fecha Fin', 'Estado', 'Diagnóstico'],
        ];
        foreach ($leaves as $l) {
            $leaveRows[] = [
                $l->id,
                $l->patient ? "{$l->patient->first_name} {$l->patient->last_name}" : 'N/A',
                $l->patient?->national_id ?? 'N/A',
                $l->patient?->department?->name ?? 'General',
                strtoupper($l->type->value),
                $l->days,
                $l->start_date->toDateString(),
                $l->end_date->toDateString(),
                strtoupper($l->status->value),
                $l->diagnosis,
            ];
        }

        $binary = $xlsx->build([
            ['name' => 'Resumen Estadístico', 'rows' => $summaryRows, 'boldRows' => $summaryBold],
            ['name' => 'Citas Médicas', 'rows' => $appointmentRows, 'boldRows' => [0]],
            ['name' => 'Reposos Médicos', 'rows' => $leaveRows, 'boldRows' => [0]],
        ]);

        $filename = "estadisticas_servicio_medico_mercal_{$from}_{$to}.xlsx";

        return response($binary, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }
}
