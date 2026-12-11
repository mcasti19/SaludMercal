<?php

namespace Tests\Feature\Api;

use App\Enums\AppointmentStatus;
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

class RolesAndWalkInTest extends TestCase
{
    use RefreshDatabase;

    public function test_nurse_role_is_removed_and_rejected(): void
    {
        $this->assertNull(UserRole::tryFrom('nurse'));

        $this->actingAsRole(UserRole::LogicalSecurity);
        $this->postJson('/api/v1/users', [
            'name' => 'Deprecated Nurse',
            'username' => 'nurse.removed',
            'email' => 'nurse@mercal.gob.ve',
            'role' => 'nurse',
            'password' => 'Password123*',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');
    }

    public function test_analyst_only_views_patients_and_updates_family_group(): void
    {
        $sede = Location::factory()->create();
        $analyst = User::factory()->role(UserRole::Analyst)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create([
            'location_id' => $sede->id,
            'blood_type' => 'O+',
            'allergies' => 'Ninguna',
        ]);

        Sanctum::actingAs($analyst);

        // Allowed: view patients and update family group (beneficiaries).
        $this->getJson('/api/v1/patients')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/patients/{$patient->id}")->assertOk();

        // Scalar and clinical fields sent by analyst are ignored; only beneficiaries are updated.
        $this->putJson("/api/v1/patients/{$patient->id}", [
            'blood_type' => 'AB-',
            'allergies' => 'Intento clínico',
            'beneficiaries' => [[
                'first_name' => 'Elena',
                'last_name' => 'Martínez',
                'relationship' => 'conyuge',
            ]],
        ])
            ->assertOk()
            ->assertJsonPath('data.blood_type', 'O+')
            ->assertJsonPath('data.allergies', 'Ninguna')
            ->assertJsonCount(1, 'data.beneficiaries');

        // Forbidden: creating/deleting patients, appointments, medical leaves, exams, reports, doctors write, users.
        $this->postJson('/api/v1/patients', ['national_id' => 'V-88888888'])->assertForbidden();
        $this->deleteJson("/api/v1/patients/{$patient->id}")->assertForbidden();
        $this->getJson('/api/v1/appointments')->assertForbidden();
        $this->getJson('/api/v1/medical-leaves')->assertForbidden();
        $this->getJson("/api/v1/patients/{$patient->id}/medical-exams")->assertForbidden();
        $this->getJson('/api/v1/reports/summary')->assertForbidden();
        $this->getJson('/api/v1/users')->assertForbidden();
    }

    public function test_area_supervisor_manages_operations_and_approves_leaves_but_cannot_delete_anything(): void
    {
        $sede = Location::factory()->create();
        $supervisor = User::factory()->role(UserRole::AreaSupervisor)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create(['location_id' => $sede->id]);
        $doctor = Doctor::factory()->create(['location_id' => $sede->id]);
        $appointment = Appointment::factory()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'location_id' => $sede->id,
        ]);
        $exam = MedicalExam::factory()->create([
            'patient_id' => $patient->id,
            'location_id' => $sede->id,
        ]);
        $leave = MedicalLeave::factory()->create([
            'patient_id' => $patient->id,
            'location_id' => $sede->id,
        ]);
        $targetUser = User::factory()->role(UserRole::Employee)->create(['location_id' => $sede->id]);

        Sanctum::actingAs($supervisor);

        // Sees operational data & reports and can approve leaves.
        $this->getJson('/api/v1/patients')->assertOk();
        $this->getJson('/api/v1/appointments')->assertOk();
        $this->getJson('/api/v1/reports/summary')->assertOk();
        $this->postJson("/api/v1/medical-leaves/{$leave->id}/review", ['status' => 'approved'])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        // Cannot delete anything.
        $this->deleteJson("/api/v1/patients/{$patient->id}")->assertForbidden();
        $this->deleteJson("/api/v1/appointments/{$appointment->id}")->assertForbidden();
        $this->deleteJson("/api/v1/doctors/{$doctor->id}")->assertForbidden();
        $this->deleteJson("/api/v1/medical-exams/{$exam->id}")->assertForbidden();
        $this->deleteJson("/api/v1/medical-leaves/{$leave->id}")->assertForbidden();
        $this->deleteJson("/api/v1/users/{$targetUser->id}")->assertForbidden();
    }

    public function test_receptionist_only_manages_appointments(): void
    {
        $sede = Location::factory()->create();
        $receptionist = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create(['location_id' => $sede->id]);
        $doctor = Doctor::factory()->create(['location_id' => $sede->id]);
        $leave = MedicalLeave::factory()->create(['patient_id' => $patient->id, 'location_id' => $sede->id]);

        Sanctum::actingAs($receptionist);

        $this->getJson('/api/v1/appointments')->assertOk();
        $this->getJson('/api/v1/doctors')->assertOk();
        $this->getJson("/api/v1/patients/{$patient->id}")->assertForbidden();
        $this->putJson("/api/v1/patients/{$patient->id}", ['phone' => '0412-1111111'])->assertForbidden();
        $this->getJson('/api/v1/medical-leaves')->assertForbidden();
        $this->postJson("/api/v1/medical-leaves/{$leave->id}/review", ['status' => 'approved'])->assertForbidden();
        $this->getJson("/api/v1/patients/{$patient->id}/medical-exams")->assertForbidden();
        $this->getJson('/api/v1/reports/summary')->assertForbidden();
        $this->postJson('/api/v1/service-commissions', ['national_id' => $patient->national_id])->assertForbidden();
        $this->deleteJson("/api/v1/doctors/{$doctor->id}")->assertForbidden();
    }

    public function test_walk_in_attendance_for_general_medicine_and_pediatrics_and_doctor_medical_update(): void
    {
        $sede = Location::factory()->create();
        $general = Specialty::factory()->create([
            'name' => 'Medicina General',
            'requires_referral' => false,
            'requires_appointment' => false,
        ]);
        $pediatria = Specialty::factory()->create([
            'name' => 'Pediatría',
            'requires_referral' => false,
            'requires_appointment' => false,
        ]);
        $cardio = Specialty::factory()->create([
            'name' => 'Cardiología',
            'requires_referral' => true,
            'requires_appointment' => true,
        ]);

        $docUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        $doctor = Doctor::factory()->withWeekdaySchedule()->create([
            'user_id' => $docUser->id,
            'specialty_id' => $general->id,
            'location_id' => $sede->id,
        ]);
        $doctor->assignSpecialties([$general->id, $pediatria->id], $general->id);

        $empUser = User::factory()->role(UserRole::Employee)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create([
            'user_id' => $empUser->id,
            'location_id' => $sede->id,
            'national_id' => 'V-22446688',
            'blood_type' => null,
        ]);
        $child = $patient->beneficiaries()->create([
            'first_name' => 'Mateo',
            'last_name' => 'Pérez',
            'relationship' => 'hijo',
            'is_active' => true,
        ]);

        // 1. Employee cannot book scheduled appointments in Medicina General or Pediatría.
        Sanctum::actingAs($empUser);
        foreach ([$general->id, $pediatria->id] as $walkInSpecId) {
            $this->postJson('/api/v1/appointments', [
                'doctor_id' => $doctor->id,
                'specialty_id' => $walkInSpecId,
                'scheduled_date' => $this->nextMonday()->toDateString(),
                'start_time' => '09:00',
                'reason' => 'Intento cita previa',
            ])->assertJsonValidationErrors('specialty_id');
        }

        // 2. Doctor looks up the walk-in patient by cédula, updates clinical ficha, records walk-in, and emits referral!
        Sanctum::actingAs($docUser);

        $this->getJson('/api/v1/patients?walk_in_lookup=1&search=V-22446688')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $patient->id);

        // Doctor can update ONLY clinical medical fields (blood_type, allergies, emergency contact), not beneficiaries.
        $this->putJson("/api/v1/patients/{$patient->id}", [
            'blood_type' => 'O+',
            'allergies' => 'Penicilina',
            'emergency_contact_name' => 'Ana Pérez',
            'emergency_contact_phone' => '0414-5550000',
            'beneficiaries' => [[
                'first_name' => 'Intruso',
                'last_name' => 'Test',
                'relationship' => 'conyuge',
            ]],
        ])
            ->assertOk()
            ->assertJsonPath('data.blood_type', 'O+')
            ->assertJsonPath('data.allergies', 'Penicilina')
            ->assertJsonCount(1, 'data.beneficiaries'); // Still only Mateo

        // Doctor clicks "Asistió a Medicina General" for titular -> recorded as completed walk-in.
        $walkInId = $this->postJson("/api/v1/patients/{$patient->id}/walk-in-attendance", [
            'specialty_id' => $general->id,
            'notes' => 'Paciente evaluado por orden de llegada, TA 150/95.',
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', AppointmentStatus::Completed->value)
            ->assertJsonPath('data.visit_mode', 'walk_in')
            ->assertJsonPath('data.specialty_id', $general->id)
            ->json('data.id');

        // Doctor clicks "Asistió a Pediatría" for child beneficiary -> also recorded as completed walk-in.
        $this->postJson("/api/v1/patients/{$patient->id}/walk-in-attendance", [
            'specialty_id' => $pediatria->id,
            'beneficiary_id' => $child->id,
            'notes' => 'Control niño sano.',
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', AppointmentStatus::Completed->value)
            ->assertJsonPath('data.visit_mode', 'walk_in')
            ->assertJsonPath('data.beneficiary_id', $child->id);

        // Doctor refers patient to Cardiología using the walk-in attendance as source_appointment_id.
        $this->postJson('/api/v1/medical-referrals', [
            'source_appointment_id' => $walkInId,
            'target_specialty_id' => $cardio->id,
            'priority' => 'urgent',
            'notes' => 'Hipertensión arterial detectada en Medicina General.',
        ])->assertCreated();
    }
}
