<?php

namespace Database\Seeders;

use App\Enums\MedicalReferralStatus;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\MedicalReferral;
use App\Models\Patient;
use App\Models\Specialty;
use Illuminate\Database\Seeder;

/**
 * Seeds sample pending referrals emitted by General Medicine so reception sees actionable cases immediately.
 */
class MedicalReferralSeeder extends Seeder
{
    public function run(): void
    {
        $generalSpecialty = Specialty::where('name', 'Medicina General')->first();
        $cardioSpecialty = Specialty::where('name', 'Cardiología')->first();
        $traumaSpecialty = Specialty::where('name', 'Traumatología')->first();

        $generalDoctor = $generalSpecialty
            ? Doctor::where('specialty_id', $generalSpecialty->id)->first()
            : null;

        if (! $generalDoctor || ! $cardioSpecialty || ! $traumaSpecialty) {
            return;
        }

        $patients = Patient::query()->orderBy('id')->limit(2)->get();
        if ($patients->isEmpty()) {
            return;
        }

        $primaryPatient = $patients->first();
        $secondaryPatient = $patients->count() > 1 ? $patients->get(1) : $primaryPatient;

        $sourceAppointment = Appointment::query()
            ->where('patient_id', $primaryPatient->id)
            ->where('doctor_id', $generalDoctor->id)
            ->first();

        MedicalReferral::updateOrCreate(
            [
                'patient_id' => $primaryPatient->id,
                'target_specialty_id' => $cardioSpecialty->id,
                'status' => MedicalReferralStatus::Pending->value,
            ],
            [
                'source_appointment_id' => $sourceAppointment?->id,
                'referring_doctor_id' => $generalDoctor->id,
                'location_id' => $primaryPatient->location_id,
                'priority' => 'urgent',
                'notes' => 'Paciente refiere palpitaciones ocasionales e hipertensión limítrofe (145/90 mmHg). Se remite para evaluación cardiológica y electrocardiograma de control.',
                'created_by' => $generalDoctor->user_id,
            ]
        );

        MedicalReferral::updateOrCreate(
            [
                'patient_id' => $secondaryPatient->id,
                'target_specialty_id' => $traumaSpecialty->id,
                'status' => MedicalReferralStatus::Pending->value,
            ],
            [
                'referring_doctor_id' => $generalDoctor->id,
                'location_id' => $secondaryPatient->location_id,
                'priority' => 'normal',
                'notes' => 'Dolor cervical persistente tras jornada operativa. Remitir a Traumatología para valoración y posible terapia física.',
                'created_by' => $generalDoctor->user_id,
            ]
        );
    }
}
