<?php

namespace Tests\Feature\Api;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalReferralStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\MedicalReferral;
use App\Models\Patient;
use App\Models\Specialty;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MedicalReferralTest extends TestCase
{
    use RefreshDatabase;

    public function test_general_medicine_doctor_can_refer_patient_and_reception_can_schedule_it(): void
    {
        $sede = Location::factory()->create();
        $general = Specialty::factory()->create(['name' => 'Medicina General']);
        $cardio = Specialty::factory()->create(['name' => 'Cardiología']);
        $trauma = Specialty::factory()->create(['name' => 'Traumatología']);

        $generalUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        $generalDoc = Doctor::factory()->create([
            'user_id' => $generalUser->id,
            'specialty_id' => $general->id,
            'location_id' => $sede->id,
        ]);

        // Multi-specialty cardiologist whose primary specialty is Traumatología, secondary Cardiología.
        $cardioDoc = Doctor::factory()->withWeekdaySchedule()->create([
            'specialty_id' => $trauma->id,
            'location_id' => $sede->id,
        ]);
        $cardioDoc->assignSpecialties([$trauma->id, $cardio->id], $trauma->id);

        $patient = Patient::factory()->create(['location_id' => $sede->id]);
        $sourceApt = Appointment::factory()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $generalDoc->id,
            'specialty_id' => $general->id,
            'location_id' => $sede->id,
            'status' => AppointmentStatus::Completed,
        ]);

        Sanctum::actingAs($generalUser, ['doctor']);

        // General medicine doctor cannot refer to Medicina General itself.
        $this->postJson('/api/v1/medical-referrals', [
            'source_appointment_id' => $sourceApt->id,
            'target_specialty_id' => $general->id,
            'notes' => 'Control general adicional.',
        ])->assertJsonValidationErrors('target_specialty_id');

        $referralId = $this->postJson('/api/v1/medical-referrals', [
            'source_appointment_id' => $sourceApt->id,
            'target_specialty_id' => $cardio->id,
            'priority' => 'urgent',
            'notes' => 'Presión arterial elevada persistente, requiere evaluación cardiológica.',
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.priority', 'urgent')
            ->assertJsonPath('data.patient_id', $patient->id)
            ->json('data.id');

        // Reception sees the pending referral with the doctor's clinical note and schedules it.
        $reception = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $sede->id]);
        Sanctum::actingAs($reception, ['receptionist']);

        $this->getJson('/api/v1/medical-referrals?status=pending')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.notes', 'Presión arterial elevada persistente, requiere evaluación cardiológica.');

        $appointmentResponse = $this->postJson('/api/v1/appointments', [
            'patient_id' => $patient->id,
            'doctor_id' => $cardioDoc->id,
            'referral_id' => $referralId,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '09:00',
            'reason' => 'Referencia Medicina General: Cardiología',
        ])->assertCreated();

        // Scheduled appointment uses the referred specialty even if the doctor's primary is different.
        $appointmentResponse->assertJsonPath('data.specialty_id', $cardio->id);

        $this->assertDatabaseHas('medical_referrals', [
            'id' => $referralId,
            'status' => MedicalReferralStatus::Scheduled->value,
            'target_appointment_id' => $appointmentResponse->json('data.id'),
            'scheduled_by' => $reception->id,
        ]);

        // Cannot schedule the same referral twice.
        $this->postJson('/api/v1/appointments', [
            'patient_id' => $patient->id,
            'doctor_id' => $cardioDoc->id,
            'referral_id' => $referralId,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '09:30',
            'reason' => 'Intento duplicado',
        ])->assertJsonValidationErrors('referral_id');
    }

    public function test_specialist_doctor_cannot_emit_referrals(): void
    {
        $sede = Location::factory()->create();
        $cardio = Specialty::factory()->create(['name' => 'Cardiología']);
        $trauma = Specialty::factory()->create(['name' => 'Traumatología']);

        $cardioUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        Doctor::factory()->create([
            'user_id' => $cardioUser->id,
            'specialty_id' => $cardio->id,
            'location_id' => $sede->id,
        ]);
        $patient = Patient::factory()->create(['location_id' => $sede->id]);

        Sanctum::actingAs($cardioUser, ['doctor']);

        $this->postJson('/api/v1/medical-referrals', [
            'patient_id' => $patient->id,
            'target_specialty_id' => $trauma->id,
            'notes' => 'Intento de referencia desde especialista.',
        ])->assertForbidden();
    }

    public function test_referral_can_be_cancelled_while_pending_and_respects_sede_isolation(): void
    {
        $sedeA = Location::factory()->create();
        $sedeB = Location::factory()->create();
        $general = Specialty::factory()->create(['name' => 'Medicina General']);
        $cardio = Specialty::factory()->create(['name' => 'Cardiología']);

        $generalUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sedeA->id]);
        $generalDoc = Doctor::factory()->create([
            'user_id' => $generalUser->id,
            'specialty_id' => $general->id,
            'location_id' => $sedeA->id,
        ]);
        $patient = Patient::factory()->create(['location_id' => $sedeA->id]);

        $referral = MedicalReferral::create([
            'patient_id' => $patient->id,
            'referring_doctor_id' => $generalDoc->id,
            'target_specialty_id' => $cardio->id,
            'location_id' => $sedeA->id,
            'priority' => 'normal',
            'status' => MedicalReferralStatus::Pending,
            'notes' => 'Evaluación inicial requerida.',
            'created_by' => $generalUser->id,
        ]);

        // Staff in another sede cannot see or cancel it.
        $otherReception = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $sedeB->id]);
        Sanctum::actingAs($otherReception, ['receptionist']);
        $this->getJson('/api/v1/medical-referrals')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson("/api/v1/medical-referrals/{$referral->id}/cancel")->assertNotFound();

        // Logical security has no access.
        $this->actingAsRole(UserRole::LogicalSecurity);
        $this->getJson('/api/v1/medical-referrals')->assertForbidden();

        // Referring doctor can cancel while pending.
        Sanctum::actingAs($generalUser, ['doctor']);
        $this->postJson("/api/v1/medical-referrals/{$referral->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');
    }

    public function test_non_general_specialty_requires_referral_or_prior_completed_visit_and_isolates_beneficiaries(): void
    {
        $sede = Location::factory()->create();
        $general = Specialty::factory()->create(['name' => 'Medicina General', 'requires_referral' => false, 'requires_appointment' => false]);
        $directSpec = Specialty::factory()->create(['name' => 'Medicina Interna', 'requires_referral' => false, 'requires_appointment' => true]);
        $cardio = Specialty::factory()->create(['name' => 'Cardiología', 'requires_referral' => true]);
        $trauma = Specialty::factory()->create(['name' => 'Traumatología', 'requires_referral' => true]);

        $generalUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        $generalDoc = Doctor::factory()->withWeekdaySchedule()->create([
            'user_id' => $generalUser->id,
            'specialty_id' => $general->id,
            'location_id' => $sede->id,
        ]);
        $directDoc = Doctor::factory()->withWeekdaySchedule()->create([
            'specialty_id' => $directSpec->id,
            'location_id' => $sede->id,
        ]);

        // Multi-specialty doctor: primary Traumatología, secondary Cardiología.
        $multiDoc = Doctor::factory()->withWeekdaySchedule()->create([
            'specialty_id' => $trauma->id,
            'location_id' => $sede->id,
        ]);
        $multiDoc->assignSpecialties([$trauma->id, $cardio->id], $trauma->id);

        $empUser = User::factory()->role(UserRole::Employee)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create(['user_id' => $empUser->id, 'location_id' => $sede->id]);
        $beneficiary = $patient->beneficiaries()->create([
            'first_name' => 'Ana',
            'last_name' => 'Pérez',
            'relationship' => 'hija',
            'is_active' => true,
        ]);

        Sanctum::actingAs($empUser, ['employee']);

        // 1. Medicina General is walk-in only (rejects scheduled booking); Medicina Interna books directly.
        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $generalDoc->id,
            'specialty_id' => $general->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '08:00',
            'reason' => 'Intento cita previa en Medicina General',
        ])->assertJsonValidationErrors('specialty_id');

        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $directDoc->id,
            'specialty_id' => $directSpec->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '08:00',
            'reason' => 'Evaluación directa sin requerir referencia',
        ])->assertCreated()->assertJsonPath('data.specialty_id', $directSpec->id);

        // 2. First-time booking in Cardiología (multi-specialty doctor) without referral or completed visit fails.
        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '09:00',
            'reason' => 'Chequeo cardíaco directo sin referencia',
        ])->assertJsonValidationErrors('specialty_id');

        // 3. Emit a pending referral to Cardiología for the titular, and verify employee can view it and book automatically.
        $referral = MedicalReferral::create([
            'patient_id' => $patient->id,
            'referring_doctor_id' => $generalDoc->id,
            'target_specialty_id' => $cardio->id,
            'location_id' => $sede->id,
            'priority' => 'normal',
            'status' => MedicalReferralStatus::Pending,
            'notes' => 'Referencia a cardiología para titular.',
            'created_by' => $generalUser->id,
        ]);

        $this->getJson('/api/v1/medical-referrals?status=pending')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // Titular referral does NOT unlock Cardiología for the beneficiary.
        $this->postJson('/api/v1/appointments', [
            'beneficiary_id' => $beneficiary->id,
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '09:30',
            'reason' => 'Cita para familiar sin referencia propia',
        ])->assertJsonValidationErrors('specialty_id');

        // Employee books Cardiología directly (without passing referral_id); pending referral is matched & consumed.
        $cardioApptId = $this->postJson('/api/v1/appointments', [
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '10:00',
            'reason' => 'Primera evaluación cardiológica con referencia',
        ])->assertCreated()
            ->assertJsonPath('data.specialty_id', $cardio->id)
            ->json('data.id');

        $this->assertDatabaseHas('medical_referrals', [
            'id' => $referral->id,
            'status' => MedicalReferralStatus::Scheduled->value,
            'target_appointment_id' => $cardioApptId,
        ]);

        // While that first Cardiología visit is not yet completed (and referral is now consumed), booking another fails.
        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '10:30',
            'reason' => 'Control antes de completar primera cita',
        ])->assertJsonValidationErrors('specialty_id');

        // 4. Mark the first Cardiología appointment completed -> subsequent Cardiología booking succeeds directly!
        Appointment::query()->whereKey($cardioApptId)->update([
            'status' => AppointmentStatus::Completed,
            'completed_at' => now(),
        ]);

        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '11:00',
            'reason' => 'Control sucesivo directo en cardiología',
        ])->assertCreated()->assertJsonPath('data.specialty_id', $cardio->id);

        // Titular's completed Cardiología visit still does NOT unlock Traumatología or Cardiología for beneficiary.
        $this->postJson('/api/v1/appointments', [
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $trauma->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '11:30',
            'reason' => 'Traumatología sin historial ni referencia',
        ])->assertJsonValidationErrors('specialty_id');

        $this->postJson('/api/v1/appointments', [
            'beneficiary_id' => $beneficiary->id,
            'doctor_id' => $multiDoc->id,
            'specialty_id' => $cardio->id,
            'scheduled_date' => $this->nextMonday()->toDateString(),
            'start_time' => '11:30',
            'reason' => 'Cardiología para familiar sin evaluación previa',
        ])->assertJsonValidationErrors('specialty_id');
    }
}
