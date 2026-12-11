<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalReferralStatus;
use App\Exceptions\InvalidStatusTransitionException;
use App\Exceptions\SlotUnavailableException;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\MedicalReferral;
use App\Models\Patient;
use App\Models\PatientBeneficiary;
use App\Models\Specialty;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AppointmentService
{
    /**
     * Free start times (H:i) for a doctor on a given date.
     *
     * @return list<string>
     */
    public function availableSlots(Doctor $doctor, CarbonInterface $date): array
    {
        $day = CarbonImmutable::parse($date->toDateString());
        $now = CarbonImmutable::now();

        if (! $doctor->is_active || $day->lt($now->startOfDay()) || $this->isOnTimeOff($doctor, $day)) {
            return [];
        }

        $booked = $doctor->appointments()
            ->occupyingSlot()
            ->whereDate('scheduled_date', $day->toDateString())
            ->pluck('start_time')
            ->map(fn (string $time) => substr($time, 0, 5))
            ->all();

        $duration = max(5, $doctor->slot_duration_minutes);
        $slots = [];

        foreach ($doctor->schedules()->where('day_of_week', $day->dayOfWeek)->get() as $schedule) {
            $cursor = $day->setTimeFromTimeString($schedule->start_time);
            $end = $day->setTimeFromTimeString($schedule->end_time);

            while ($cursor->addMinutes($duration)->lte($end)) {
                $label = $cursor->format('H:i');

                if ($cursor->gt($now) && ! in_array($label, $booked, true)) {
                    $slots[] = $label;
                }

                $cursor = $cursor->addMinutes($duration);
            }
        }

        $slots = array_values(array_unique($slots));
        sort($slots);

        return $slots;
    }

    /**
     * @param  array{patient_id:int, beneficiary_id?:?int, doctor_id:int, specialty_id?:?int, scheduled_date:string, start_time:string, reason:string, notes?:?string, referral_id?:?int, is_courtesy?:bool, courtesy_guest_name?:?string, courtesy_guest_national_id?:?string, courtesy_relationship?:?string, courtesy_notes?:?string}  $data
     */
    public function book(array $data, User $actor): Appointment
    {
        return DB::transaction(function () use ($data, $actor) {
            $doctor = Doctor::query()->with('specialties')->lockForUpdate()->findOrFail($data['doctor_id']);
            $date = CarbonImmutable::parse($data['scheduled_date']);
            $start = substr($data['start_time'], 0, 5);

            $referral = null;
            $requestedSpecialtyId = isset($data['specialty_id']) ? (int) $data['specialty_id'] : null;

            if (! empty($data['referral_id'])) {
                $referral = MedicalReferral::query()->lockForUpdate()->findOrFail($data['referral_id']);

                if ($referral->status !== MedicalReferralStatus::Pending) {
                    throw ValidationException::withMessages(['referral_id' => ['La referencia ya fue ubicada o cancelada.']]);
                }

                if ((int) $referral->patient_id !== (int) $data['patient_id']) {
                    throw ValidationException::withMessages(['referral_id' => ['La referencia no corresponde al paciente seleccionado.']]);
                }

                if (array_key_exists('beneficiary_id', $data) && ($data['beneficiary_id'] !== null ? (int) $data['beneficiary_id'] : null) !== ($referral->beneficiary_id !== null ? (int) $referral->beneficiary_id : null)) {
                    throw ValidationException::withMessages(['beneficiary_id' => ['La referencia corresponde a otro integrante del grupo familiar.']]);
                }

                if ($requestedSpecialtyId !== null && $requestedSpecialtyId !== (int) $referral->target_specialty_id) {
                    throw ValidationException::withMessages(['specialty_id' => ['La especialidad seleccionada no coincide con la referencia médica.']]);
                }

                if (! $doctor->holdsSpecialty((int) $referral->target_specialty_id)) {
                    throw ValidationException::withMessages(['doctor_id' => ['El médico seleccionado no atiende la especialidad referida.']]);
                }

                $specialtyId = (int) $referral->target_specialty_id;
            } else {
                $specialtyId = $requestedSpecialtyId ?? (int) $doctor->specialty_id;

                if (! $doctor->holdsSpecialty($specialtyId)) {
                    throw ValidationException::withMessages(['doctor_id' => ['El médico seleccionado no atiende la especialidad indicada.']]);
                }
            }

            $beneficiaryId = array_key_exists('beneficiary_id', $data) && $data['beneficiary_id'] !== null
                ? (int) $data['beneficiary_id']
                : ($referral?->beneficiary_id !== null ? (int) $referral->beneficiary_id : null);

            $isCourtesy = ! empty($data['is_courtesy']);
            $specialty = Specialty::query()->findOrFail($specialtyId);

            if ($isCourtesy) {
                $beneficiaryId = null;
            } else {
                if (! $specialty->requires_appointment) {
                    throw ValidationException::withMessages([
                        'specialty_id' => ['La especialidad seleccionada atiende por orden de llegada y no requiere cita previa.'],
                    ]);
                }

                if (! $referral) {
                    $referral = $this->resolveSpecialtyEligibility(
                        (int) $data['patient_id'],
                        $beneficiaryId,
                        $specialty
                    );
                }
            }

            $this->assertSlotIsFree($doctor, $date, $start);
            $this->assertPatientIsFree((int) $data['patient_id'], $date, $start);

            try {
                $appointment = Appointment::create([
                    'patient_id' => $data['patient_id'],
                    'beneficiary_id' => $beneficiaryId,
                    'doctor_id' => $doctor->id,
                    'specialty_id' => $specialtyId,
                    'location_id' => $doctor->location_id,
                    'scheduled_date' => $date->toDateString(),
                    'start_time' => $start,
                    'end_time' => $date->setTimeFromTimeString($start)->addMinutes($doctor->slot_duration_minutes)->format('H:i'),
                    'status' => AppointmentStatus::Pending,
                    'visit_mode' => 'scheduled',
                    'reason' => $data['reason'],
                    'notes' => $data['notes'] ?? null,
                    'is_courtesy' => $isCourtesy,
                    'courtesy_guest_name' => $isCourtesy ? $data['courtesy_guest_name'] : null,
                    'courtesy_guest_national_id' => $isCourtesy ? $data['courtesy_guest_national_id'] : null,
                    'courtesy_relationship' => $isCourtesy ? $data['courtesy_relationship'] : null,
                    'courtesy_notes' => $isCourtesy ? ($data['courtesy_notes'] ?? null) : null,
                    'created_by' => $actor->id,
                ]);
            } catch (UniqueConstraintViolationException) {
                throw new SlotUnavailableException;
            }

            if ($referral) {
                $referral->update([
                    'status' => MedicalReferralStatus::Scheduled,
                    'target_appointment_id' => $appointment->id,
                    'scheduled_by' => $actor->id,
                    'scheduled_at' => now(),
                ]);
            }

            $this->recordHistory($appointment, null, AppointmentStatus::Pending, $actor);

            return $appointment;
        });
    }

    /**
     * Records a direct walk-in attendance (e.g. Medicina General or Pediatría)
     * without prior scheduled appointment, counting it immediately as completed.
     */
    public function recordWalkIn(
        Patient $patient,
        Doctor $doctor,
        int $specialtyId,
        User $actor,
        ?int $beneficiaryId = null,
        ?string $reason = null,
        ?string $notes = null,
    ): Appointment {
        return DB::transaction(function () use ($patient, $doctor, $specialtyId, $actor, $beneficiaryId, $reason, $notes) {
            $doctor->loadMissing(['specialty', 'specialties']);

            if (! $doctor->holdsSpecialty($specialtyId)) {
                throw ValidationException::withMessages([
                    'specialty_id' => ['El médico no atiende la especialidad indicada.'],
                ]);
            }

            $specialty = Specialty::query()->findOrFail($specialtyId);
            if ($specialty->requires_appointment) {
                throw ValidationException::withMessages([
                    'specialty_id' => ['Solo las especialidades por orden de llegada permiten registro directo sin cita.'],
                ]);
            }

            if ($beneficiaryId !== null) {
                $belongs = PatientBeneficiary::query()
                    ->whereKey($beneficiaryId)
                    ->where('patient_id', $patient->id)
                    ->where('is_active', true)
                    ->exists();

                if (! $belongs) {
                    throw ValidationException::withMessages([
                        'beneficiary_id' => ['El beneficiario no pertenece al paciente o está inactivo.'],
                    ]);
                }
            }

            $now = CarbonImmutable::now();

            $appointment = Appointment::create([
                'patient_id' => $patient->id,
                'beneficiary_id' => $beneficiaryId,
                'doctor_id' => $doctor->id,
                'specialty_id' => $specialty->id,
                'location_id' => $doctor->location_id ?? $patient->location_id,
                'scheduled_date' => $now->toDateString(),
                'start_time' => $now->format('H:i'),
                'end_time' => $now->addMinutes(max(5, $doctor->slot_duration_minutes))->format('H:i'),
                'status' => AppointmentStatus::Completed,
                'visit_mode' => 'walk_in',
                'reason' => $reason ?: "Asistencia por orden de llegada ({$specialty->name})",
                'notes' => $notes,
                'created_by' => $actor->id,
                'started_at' => $now,
                'completed_at' => $now,
            ]);

            $this->recordHistory($appointment, null, AppointmentStatus::Completed, $actor, 'Asistencia por orden de llegada');

            return $appointment;
        });
    }

    public function reschedule(Appointment $appointment, string $scheduledDate, string $startTime, User $actor): Appointment
    {
        return DB::transaction(function () use ($appointment, $scheduledDate, $startTime, $actor) {
            $doctor = Doctor::query()->lockForUpdate()->findOrFail($appointment->doctor_id);
            $appointment = Appointment::query()->lockForUpdate()->findOrFail($appointment->id);

            if (! in_array($appointment->status, [AppointmentStatus::Pending, AppointmentStatus::Confirmed], true)) {
                throw new InvalidStatusTransitionException($appointment->status, AppointmentStatus::Pending);
            }

            $date = CarbonImmutable::parse($scheduledDate);
            $start = substr($startTime, 0, 5);

            $this->assertSlotIsFree($doctor, $date, $start);
            $this->assertPatientIsFree($appointment->patient_id, $date, $start, $appointment->id);

            try {
                $appointment->update([
                    'scheduled_date' => $date->toDateString(),
                    'start_time' => $start,
                    'end_time' => $date->setTimeFromTimeString($start)->addMinutes($doctor->slot_duration_minutes)->format('H:i'),
                ]);
            } catch (UniqueConstraintViolationException) {
                throw new SlotUnavailableException;
            }

            $this->recordHistory($appointment, $appointment->status, $appointment->status, $actor, 'Rescheduled');

            return $appointment;
        });
    }

    public function transition(Appointment $appointment, AppointmentStatus $target, User $actor, ?string $comment = null): Appointment
    {
        return DB::transaction(function () use ($appointment, $target, $actor, $comment) {
            $appointment = Appointment::query()->lockForUpdate()->findOrFail($appointment->id);
            $from = $appointment->status;

            if (! $from->canTransitionTo($target)) {
                throw new InvalidStatusTransitionException($from, $target);
            }

            $attributes = ['status' => $target];

            match ($target) {
                AppointmentStatus::Confirmed => $attributes['confirmed_at'] = now(),
                AppointmentStatus::InProgress => $attributes['started_at'] = now(),
                AppointmentStatus::Completed => $attributes['completed_at'] = now(),
                AppointmentStatus::Cancelled => $attributes += [
                    'cancelled_at' => now(),
                    'cancelled_by' => $actor->id,
                    'cancellation_reason' => $comment,
                ],
                default => null,
            };

            $appointment->update($attributes);
            $this->recordHistory($appointment, $from, $target, $actor, $comment);

            return $appointment;
        });
    }

    private function isOnTimeOff(Doctor $doctor, CarbonInterface $day): bool
    {
        return $doctor->timeOffs()
            ->whereDate('start_date', '<=', $day->toDateString())
            ->whereDate('end_date', '>=', $day->toDateString())
            ->exists();
    }

    private function assertSlotIsFree(Doctor $doctor, CarbonInterface $date, string $start): void
    {
        if (! in_array($start, $this->availableSlots($doctor, $date), true)) {
            throw new SlotUnavailableException;
        }
    }

    private function assertPatientIsFree(int $patientId, CarbonInterface $date, string $start, ?int $ignoreId = null): void
    {
        $conflict = Appointment::query()
            ->occupyingSlot()
            ->where('patient_id', $patientId)
            ->whereDate('scheduled_date', $date->toDateString())
            ->where('start_time', $start)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();

        if ($conflict) {
            throw new SlotUnavailableException('The patient already has an appointment at that time.');
        }
    }

    /**
     * Specialties marked as `requires_referral` require either an active Medicina General
     * referral or a previously completed appointment in that specialty for the exact person
     * (titular or specific beneficiary). Returns the pending referral to consume, if any.
     */
    private function resolveSpecialtyEligibility(int $patientId, ?int $beneficiaryId, Specialty $specialty): ?MedicalReferral
    {
        if (! $specialty->requires_referral) {
            return null;
        }

        $specialtyId = (int) $specialty->id;

        $pendingReferral = MedicalReferral::query()
            ->where('patient_id', $patientId)
            ->when(
                $beneficiaryId !== null,
                fn ($q) => $q->where('beneficiary_id', $beneficiaryId),
                fn ($q) => $q->whereNull('beneficiary_id'),
            )
            ->where('target_specialty_id', $specialtyId)
            ->where('status', MedicalReferralStatus::Pending)
            ->orderBy('id')
            ->lockForUpdate()
            ->first();

        if ($pendingReferral) {
            return $pendingReferral;
        }

        $hasCompletedInSpecialty = Appointment::query()
            ->where('patient_id', $patientId)
            ->when(
                $beneficiaryId !== null,
                fn ($q) => $q->where('beneficiary_id', $beneficiaryId),
                fn ($q) => $q->whereNull('beneficiary_id'),
            )
            ->where('specialty_id', $specialtyId)
            ->where('status', AppointmentStatus::Completed)
            ->exists();

        if ($hasCompletedInSpecialty) {
            return null;
        }

        throw ValidationException::withMessages([
            'specialty_id' => [
                'Para solicitar una cita en esta especialidad por primera vez debe contar con una referencia de Medicina General o haber sido atendido previamente en la especialidad.',
            ],
        ]);
    }

    private function recordHistory(Appointment $appointment, ?AppointmentStatus $from, AppointmentStatus $to, User $actor, ?string $comment = null): void
    {
        $appointment->statusHistory()->create([
            'from_status' => $from,
            'to_status' => $to,
            'changed_by' => $actor->id,
            'comment' => $comment,
        ]);
    }
}
