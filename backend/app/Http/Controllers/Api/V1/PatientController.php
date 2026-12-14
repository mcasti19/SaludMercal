<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\PatientRequest;
use App\Http\Resources\AppointmentResource;
use App\Http\Resources\PatientResource;
use App\Models\Appointment;
use App\Models\Patient;
use App\Services\EmployeeDirectory\EmployeeDirectory;
use App\Services\AppointmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class PatientController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Patient::class);

        $user = $request->user();
        $isWalkInLookup = $request->boolean('walk_in_lookup')
            && $request->filled('search')
            && $user->hasRole(UserRole::Doctor)
            && ($user->doctor()->with(['specialty', 'specialties'])->first()?->holdsWalkInSpecialty() ?? false);

        $patients = Patient::query()
            ->with(['department', 'location', 'beneficiaries'])
            ->when(! $isWalkInLookup, fn ($q) => $q->visibleTo($user))
            ->search($request->query('search'))
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('location_id'), fn ($q) => $q->where('location_id', $request->integer('location_id')))
            ->when($request->has('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->orderBy('last_name')->orderBy('first_name')
            ->paginate($this->perPage($request));

        return PatientResource::collection($patients);
    }

    public function show(Request $request, Patient $patient): PatientResource
    {
        $this->authorize('view', $patient);

        $user = $request->user();
        $isDoctor = $user->hasRole(UserRole::Doctor);

        return new PatientResource(
            $patient->load([
                'department',
                'location',
                'beneficiaries' => fn ($q) => $q->orderBy('id'),
                'appointments' => fn ($q) => $q
                    ->when($isDoctor, fn ($aq) => $aq->visibleTo($user))
                    ->orderByDesc('scheduled_date')
                    ->orderByDesc('start_time'),
                'appointments.doctor.specialty',
                'appointments.location',
                'appointments.beneficiary',
                'medicalLeaves' => fn ($q) => $q
                    ->when($isDoctor, fn ($lq) => $lq->visibleTo($user))
                    ->orderByDesc('start_date'),
                'medicalLeaves.doctor',
                'medicalLeaves.reviewer',
            ])
        );
    }

    /** The patient record linked to the authenticated user (employee portal). */
    public function me(Request $request): PatientResource
    {
        $patient = $request->user()->patient()->with(['department', 'location', 'beneficiaries'])->firstOrFail();

        return new PatientResource($patient);
    }

    public function store(PatientRequest $request): JsonResponse
    {
        $this->authorize('createManual', Patient::class);

        $data = $request->validated();
        $data['source'] = 'manual';
        $beneficiariesData = $data['beneficiaries'] ?? null;
        unset($data['beneficiaries']);

        $patient = \Illuminate\Support\Facades\DB::transaction(function () use ($data, $beneficiariesData) {
            $patient = Patient::create($data);

            if (is_array($beneficiariesData)) {
                foreach ($beneficiariesData as $bData) {
                    if (empty($bData['_delete'])) {
                        unset($bData['_delete'], $bData['id']);
                        $patient->beneficiaries()->create($bData);
                    }
                }
            }

            return $patient;
        });

        return (new PatientResource($patient->refresh()->load(['department', 'location', 'beneficiaries'])))
            ->response()->setStatusCode(201);
    }

    public function update(PatientRequest $request, Patient $patient, EmployeeDirectory $directory): PatientResource
    {
        $this->authorize('update', $patient);

        $actor = $request->user();
        $data = $request->validated();
        unset($data['enforce_child_age_limit']);

        // Identity data imported from the corporate directory is read-only.
        if ($patient->isFromDirectory()) {
            $data = \Illuminate\Support\Arr::except($data, $directory->ownedPatientFields());
        }

        $beneficiariesData = $data['beneficiaries'] ?? null;
        unset($data['beneficiaries']);

        // Analyst only manages family group (beneficiaries); Doctor only updates clinical medical info.
        if ($actor->isAnalyst()) {
            $data = [];
        } elseif ($actor->hasRole(UserRole::Doctor)) {
            $data = \Illuminate\Support\Arr::only($data, [
                'blood_type',
                'allergies',
                'emergency_contact_name',
                'emergency_contact_phone',
            ]);
            $beneficiariesData = null;
        }

        \Illuminate\Support\Facades\DB::transaction(function () use ($patient, $data, $beneficiariesData) {
            if ($data !== []) {
                $patient->update($data);
            }

            if (is_array($beneficiariesData)) {
                foreach ($beneficiariesData as $bData) {
                    if (! empty($bData['_delete']) && ! empty($bData['id'])) {
                        $patient->beneficiaries()->where('id', $bData['id'])->delete();
                        continue;
                    }

                    unset($bData['_delete']);

                    if (! empty($bData['id'])) {
                        $beneficiary = $patient->beneficiaries()->where('id', $bData['id'])->first();
                        if ($beneficiary) {
                            $beneficiary->update($bData);
                        }
                    } else {
                        unset($bData['id']);
                        $patient->beneficiaries()->create($bData);
                    }
                }
            }
        });

        return new PatientResource($patient->load(['department', 'location', 'beneficiaries']));
    }

    public function destroy(Patient $patient): Response|JsonResponse
    {
        $this->authorize('delete', $patient);

        if ($patient->appointments()->occupyingSlot()->exists()) {
            return response()->json(['message' => 'The patient has active appointments.'], 409);
        }

        $patient->delete();

        return response()->noContent();
    }

    /** Records a walk-in consultation attendance (Medicina General / Pediatría) directly from the patient record. */
    public function walkInAttendance(
        Request $request,
        Patient $patient,
        AppointmentService $appointments,
    ): JsonResponse {
        $this->authorize('view', $patient);
        $this->authorize('recordWalkIn', Appointment::class);

        $validated = $request->validate([
            'specialty_id' => ['required', 'integer', Rule::exists('specialties', 'id')->where('is_active', true)],
            'beneficiary_id' => ['nullable', 'integer', Rule::exists('patient_beneficiaries', 'id')->whereNull('deleted_at')],
            'reason' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $doctor = $request->user()->doctor()->with(['specialty', 'specialties'])->firstOrFail();

        $appointment = $appointments->recordWalkIn(
            $patient,
            $doctor,
            (int) $validated['specialty_id'],
            $request->user(),
            isset($validated['beneficiary_id']) ? (int) $validated['beneficiary_id'] : null,
            $validated['reason'] ?? null,
            $validated['notes'] ?? null,
        );

        return (new AppointmentResource(
            $appointment->load(['patient.department', 'patient.location', 'beneficiary', 'doctor.specialty', 'specialty', 'location', 'statusHistory'])
        ))->response()->setStatusCode(201);
    }
}
