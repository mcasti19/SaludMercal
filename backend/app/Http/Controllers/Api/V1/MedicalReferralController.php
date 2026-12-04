<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\MedicalReferralStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMedicalReferralRequest;
use App\Http\Resources\MedicalReferralResource;
use App\Models\Appointment;
use App\Models\MedicalReferral;
use App\Models\Patient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class MedicalReferralController extends Controller
{
    private const RELATIONS = [
        'patient',
        'beneficiary',
        'referringDoctor.specialty',
        'targetSpecialty',
        'targetAppointment.doctor',
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', MedicalReferral::class);

        $filters = $request->validate([
            'status' => ['nullable', Rule::enum(MedicalReferralStatus::class)],
            'patient_id' => ['nullable', 'integer'],
            'target_specialty_id' => ['nullable', 'integer'],
            'priority' => ['nullable', Rule::in(['normal', 'urgent'])],
        ]);

        $referrals = MedicalReferral::query()
            ->with(self::RELATIONS)
            ->visibleTo($request->user())
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['patient_id'] ?? null, fn ($q, $v) => $q->where('patient_id', $v))
            ->when($filters['target_specialty_id'] ?? null, fn ($q, $v) => $q->where('target_specialty_id', $v))
            ->when($filters['priority'] ?? null, fn ($q, $v) => $q->where('priority', $v))
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderByRaw("CASE WHEN priority = 'urgent' THEN 0 ELSE 1 END")
            ->latest('id')
            ->paginate($this->perPage($request));

        return MedicalReferralResource::collection($referrals);
    }

    public function show(MedicalReferral $medicalReferral): MedicalReferralResource
    {
        $this->authorize('view', $medicalReferral);

        return new MedicalReferralResource($medicalReferral->load(self::RELATIONS));
    }

    public function store(StoreMedicalReferralRequest $request): JsonResponse
    {
        $this->authorize('create', MedicalReferral::class);

        $data = $request->validated();
        $source = isset($data['source_appointment_id'])
            ? Appointment::query()->find($data['source_appointment_id'])
            : null;

        $patientId = (int) ($data['patient_id'] ?? $source->patient_id);
        $patient = Patient::query()->findOrFail($patientId);
        $referringDoctorId = (int) ($request->user()->doctor()->value('id') ?? $data['referring_doctor_id'] ?? $source?->doctor_id);

        $referral = MedicalReferral::create([
            'patient_id' => $patientId,
            'beneficiary_id' => $data['beneficiary_id'] ?? $source?->beneficiary_id,
            'source_appointment_id' => $source?->id,
            'referring_doctor_id' => $referringDoctorId,
            'target_specialty_id' => $data['target_specialty_id'],
            'location_id' => $source?->location_id ?? $patient->location_id,
            'priority' => $data['priority'] ?? 'normal',
            'status' => MedicalReferralStatus::Pending,
            'notes' => $data['notes'],
            'created_by' => $request->user()->id,
        ]);

        return (new MedicalReferralResource($referral->refresh()->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function cancel(MedicalReferral $medicalReferral): MedicalReferralResource
    {
        $this->authorize('cancel', $medicalReferral);

        $medicalReferral->update(['status' => MedicalReferralStatus::Cancelled]);

        return new MedicalReferralResource($medicalReferral->load(self::RELATIONS));
    }
}
