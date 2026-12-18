<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalLeaveStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Concerns\ResolvesPatientId;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReviewMedicalLeaveRequest;
use App\Http\Requests\StoreMedicalLeaveRequest;
use App\Http\Resources\MedicalLeaveResource;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Doctor;
use App\Models\MedicalLeave;
use App\Models\Patient;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MedicalLeaveController extends Controller
{
    use ResolvesPatientId;

    private const RELATIONS = ['patient', 'doctor'];

    private const DISK = 'local';

    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', MedicalLeave::class);

        $leaves = MedicalLeave::query()
            ->with(self::RELATIONS)
            ->visibleTo($request->user())
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->string('type')))
            ->when($request->filled('patient_id'), fn ($q) => $q->where('patient_id', $request->integer('patient_id')))
            ->latest('start_date')->latest('id')
            ->paginate($this->perPage($request));

        return MedicalLeaveResource::collection($leaves);
    }

    public function show(MedicalLeave $medicalLeave): MedicalLeaveResource
    {
        $this->authorize('view', $medicalLeave);

        return new MedicalLeaveResource($medicalLeave->load(self::RELATIONS));
    }

    public function store(StoreMedicalLeaveRequest $request): JsonResponse
    {
        $this->authorize('create', MedicalLeave::class);

        $data = $request->safe()->except('attachment');
        $data['patient_id'] = $this->resolvePatientId($request->user(), $data['patient_id'] ?? null);
        $data['days'] = CarbonImmutable::parse($data['start_date'])->diffInDays(CarbonImmutable::parse($data['end_date'])) + 1;

        if ($request->hasFile('attachment')) {
            $data['attachment_path'] = $request->file('attachment')->store('medical-leaves', self::DISK);
        }

        $patient = Patient::withoutGlobalScopes()->find($data['patient_id']);
        $doctor = ! empty($data['doctor_id']) ? Doctor::withoutGlobalScopes()->find($data['doctor_id']) : null;
        $appointment = ! empty($data['appointment_id']) ? Appointment::withoutGlobalScopes()->find($data['appointment_id']) : null;

        if ($appointment && (int) $appointment->patient_id !== (int) $data['patient_id']) {
            throw ValidationException::withMessages([
                'appointment_id' => ['La cita seleccionada no corresponde al paciente del reposo.'],
            ]);
        }

        if ($appointment && $appointment->status !== AppointmentStatus::Completed) {
            throw ValidationException::withMessages([
                'appointment_id' => ['Solo se puede cargar un reposo médico cuando la cita ha sido completada.'],
            ]);
        }

        if ($appointment && empty($data['doctor_id'])) {
            $data['doctor_id'] = $appointment->doctor_id;
            $doctor = Doctor::withoutGlobalScopes()->find($appointment->doctor_id);
        }

        $isStaffUploader = ! $request->user()->hasRole(UserRole::Employee);
        if (empty($data['location_id'])) {
            $data['location_id'] = $isStaffUploader
                ? ($appointment?->location_id ?? $doctor?->location_id ?? $request->user()->location_id ?? $patient?->location_id)
                : ($patient?->location_id ?? $request->user()->location_id);
        }

        // Manually scanned leaves uploaded by staff (reception/analyst/supervisor) are recorded as validated.
        if ($isStaffUploader) {
            $data['status'] = MedicalLeaveStatus::Approved;
            $data['reviewed_by'] = $request->user()->id;
            $data['reviewed_at'] = now();
        }

        $leave = MedicalLeave::create($data);

        return (new MedicalLeaveResource($leave->refresh()->load(self::RELATIONS)))
            ->response()->setStatusCode(201);
    }

    public function review(ReviewMedicalLeaveRequest $request, MedicalLeave $medicalLeave): MedicalLeaveResource
    {
        $this->authorize('review', $medicalLeave);

        abort_unless($medicalLeave->status === MedicalLeaveStatus::Pending, 409, 'This request was already reviewed.');

        $status = (string) $request->validated('status');
        $reviewNotes = $request->validated('review_notes');
        $reviewedAt = now();

        $medicalLeave->forceFill([
            'status' => $status,
            'review_notes' => $reviewNotes,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => $reviewedAt,
        ])->saveQuietly();

        AuditLog::create([
            'user_id' => $request->user()->id,
            'location_id' => $medicalLeave->location_id ?? $request->user()->location_id,
            'event' => $status,
            'auditable_type' => MedicalLeave::class,
            'auditable_id' => $medicalLeave->id,
            'old_values' => [
                'status' => MedicalLeaveStatus::Pending->value,
            ],
            'new_values' => array_filter([
                'status' => $status,
                'review_notes' => $reviewNotes,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => $reviewedAt->toIso8601String(),
            ], fn ($value) => $value !== null),
            'ip_address' => $request->ip(),
        ]);

        return new MedicalLeaveResource($medicalLeave->load(self::RELATIONS));
    }

    public function attachment(MedicalLeave $medicalLeave): StreamedResponse
    {
        $this->authorize('view', $medicalLeave);
        abort_unless($medicalLeave->attachment_path && Storage::disk(self::DISK)->exists($medicalLeave->attachment_path), 404, 'Attachment not found.');

        return Storage::disk(self::DISK)->download($medicalLeave->attachment_path);
    }

    public function destroy(MedicalLeave $medicalLeave): Response
    {
        $this->authorize('delete', $medicalLeave);

        $medicalLeave->delete();

        return response()->noContent();
    }
}
