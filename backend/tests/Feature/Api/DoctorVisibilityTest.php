<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\MedicalExam;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\Specialty;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DoctorVisibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_doctor_cannot_access_reports_or_export(): void
    {
        $this->actingAsRole(UserRole::Doctor);

        $this->getJson('/api/v1/reports/summary')->assertForbidden();
        $this->getJson('/api/v1/reports/export?format=xlsx')->assertForbidden();
        $this->getJson('/api/v1/reports/export?format=pdf')->assertForbidden();
    }

    public function test_doctor_only_sees_own_appointments_treated_patients_and_own_specialty_leaves(): void
    {
        $sede = Location::factory()->create();
        $cardio = Specialty::factory()->create(['name' => 'Cardiología']);
        $trauma = Specialty::factory()->create(['name' => 'Traumatología']);

        $cardioUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        $cardioDoc = Doctor::factory()->create([
            'user_id' => $cardioUser->id,
            'specialty_id' => $cardio->id,
            'location_id' => $sede->id,
        ]);

        $traumaDoc = Doctor::factory()->create([
            'specialty_id' => $trauma->id,
            'location_id' => $sede->id,
        ]);

        $treatedPatient = Patient::factory()->create(['location_id' => $sede->id]);
        $untreatedPatient = Patient::factory()->create(['location_id' => $sede->id]);

        // Treated patient has 1 appointment with cardioDoc and 1 with traumaDoc
        $ownAppointment = Appointment::factory()->create([
            'patient_id' => $treatedPatient->id,
            'doctor_id' => $cardioDoc->id,
            'specialty_id' => $cardio->id,
            'location_id' => $sede->id,
        ]);
        $otherSpecialtyAppointment = Appointment::factory()->create([
            'patient_id' => $treatedPatient->id,
            'doctor_id' => $traumaDoc->id,
            'specialty_id' => $trauma->id,
            'location_id' => $sede->id,
        ]);
        $untreatedAppointment = Appointment::factory()->create([
            'patient_id' => $untreatedPatient->id,
            'doctor_id' => $traumaDoc->id,
            'specialty_id' => $trauma->id,
            'location_id' => $sede->id,
            'start_time' => '10:00',
            'end_time' => '10:30',
        ]);

        // Leaves:
        // 1) Own specialty leave on treated patient -> VISIBLE
        $ownLeave = MedicalLeave::factory()->create([
            'patient_id' => $treatedPatient->id,
            'doctor_id' => $cardioDoc->id,
            'location_id' => $sede->id,
        ]);
        // 2) Different specialty leave on treated patient -> NOT VISIBLE
        $otherSpecialtyLeave = MedicalLeave::factory()->create([
            'patient_id' => $treatedPatient->id,
            'doctor_id' => $traumaDoc->id,
            'location_id' => $sede->id,
        ]);
        // 3) Leave on untreated patient (even if same specialty or null) -> NOT VISIBLE
        $untreatedLeave = MedicalLeave::factory()->create([
            'patient_id' => $untreatedPatient->id,
            'doctor_id' => null,
            'location_id' => $sede->id,
        ]);

        // Exams on untreated patient -> NOT VISIBLE
        $untreatedExam = MedicalExam::factory()->create([
            'patient_id' => $untreatedPatient->id,
            'specialty_id' => $cardio->id,
            'location_id' => $sede->id,
        ]);

        Sanctum::actingAs($cardioUser, ['doctor']);

        // 1. Appointments: only own
        $this->getJson('/api/v1/appointments')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ownAppointment->id);
        $this->getJson("/api/v1/appointments/{$otherSpecialtyAppointment->id}")->assertForbidden();
        $this->getJson("/api/v1/appointments/{$untreatedAppointment->id}")->assertForbidden();

        // 2. Patients: only treated patient, and patient show filters appointments/leaves
        $this->getJson('/api/v1/patients')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $treatedPatient->id);
        $this->getJson("/api/v1/patients/{$untreatedPatient->id}")->assertForbidden();

        $this->getJson("/api/v1/patients/{$treatedPatient->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data.appointments')
            ->assertJsonPath('data.appointments.0.id', $ownAppointment->id)
            ->assertJsonCount(1, 'data.medical_leaves')
            ->assertJsonPath('data.medical_leaves.0.id', $ownLeave->id);

        // 3. Medical leaves: only leaves of own specialties for attended patients
        $this->getJson('/api/v1/medical-leaves')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ownLeave->id);
        $this->getJson("/api/v1/medical-leaves/{$otherSpecialtyLeave->id}")->assertForbidden();
        $this->getJson("/api/v1/medical-leaves/{$untreatedLeave->id}")->assertForbidden();
        $this->postJson("/api/v1/medical-leaves/{$otherSpecialtyLeave->id}/review", ['status' => 'approved'])->assertForbidden();

        // 4. Medical exams on untreated patient: forbidden
        $this->getJson("/api/v1/patients/{$untreatedPatient->id}/medical-exams")->assertForbidden();
        $this->getJson("/api/v1/medical-exams/{$untreatedExam->id}")->assertForbidden();
    }
}
