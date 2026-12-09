<?php

namespace Tests\Feature\Api;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class DocumentsTest extends TestCase
{
    use RefreshDatabase;

    public function test_medical_leave_certificate_download_is_disabled(): void
    {
        $admin = $this->actingAsRole(UserRole::Admin);
        $patient = Patient::factory()->create();

        $leave = MedicalLeave::factory()->create([
            'patient_id' => $patient->id,
            'reviewed_by' => $admin->id,
        ]);

        $this->getJson("/api/v1/medical-leaves/{$leave->id}/certificate")
            ->assertNotFound();
    }

    public function test_staff_uploads_scanned_medical_leave_manually_and_attachment_is_required(): void
    {
        Storage::fake('local');
        $this->actingAsRole(UserRole::Admin);
        $patient = Patient::factory()->create();

        $this->postJson('/api/v1/medical-leaves', [
            'patient_id' => $patient->id,
            'type' => 'illness',
            'start_date' => '2026-11-01',
            'end_date' => '2026-11-03',
            'diagnosis' => 'Reposo manuscrito escaneado',
        ])->assertJsonValidationErrors('attachment');

        $response = $this->post('/api/v1/medical-leaves', [
            'patient_id' => $patient->id,
            'type' => 'illness',
            'start_date' => '2026-11-01',
            'end_date' => '2026-11-03',
            'diagnosis' => 'Reposo manuscrito escaneado',
            'attachment' => UploadedFile::fake()->create('reposo_escaneado.pdf', 120, 'application/pdf'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.has_attachment', true);

        $id = $response->json('data.id');
        $this->get("/api/v1/medical-leaves/{$id}/attachment")->assertOk();
    }

    public function test_child_beneficiary_requires_birth_date_and_max_age_25(): void
    {
        $this->actingAsRole(UserRole::Admin);

        $base = [
            'national_id' => 'V-19123456',
            'first_name' => 'Pedro',
            'last_name' => 'Rojas',
            'birth_date' => '1980-05-10',
        ];

        $this->postJson('/api/v1/patients', $base + [
            'beneficiaries' => [[
                'first_name' => 'Ana',
                'last_name' => 'Rojas',
                'relationship' => 'hija',
            ]],
        ])->assertJsonValidationErrors('beneficiaries.0.birth_date');

        $this->postJson('/api/v1/patients', $base + [
            'beneficiaries' => [[
                'first_name' => 'Luis',
                'last_name' => 'Rojas',
                'relationship' => 'hijo',
                'birth_date' => now()->subYears(26)->toDateString(),
            ]],
        ])->assertJsonValidationErrors('beneficiaries.0.birth_date');

        $this->postJson('/api/v1/patients', $base + [
            'beneficiaries' => [[
                'first_name' => 'Sofía',
                'last_name' => 'Rojas',
                'relationship' => 'hija',
                'birth_date' => now()->subYears(25)->toDateString(),
            ]],
        ])->assertCreated();
    }

    public function test_completed_appointment_prescription_pdf_download(): void
    {
        $this->actingAsRole(UserRole::Admin);
        $doctor = Doctor::factory()->create();
        $patient = Patient::factory()->create();

        $appointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'status' => AppointmentStatus::Completed,
            'notes' => 'Tomar Paracetamol 500mg cada 8 horas por 3 dias.',
        ]);

        $response = $this->get("/api/v1/appointments/{$appointment->id}/prescription");

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertNotEmpty($response->getContent());
    }

    public function test_prescription_rejected_if_appointment_not_completed(): void
    {
        $this->actingAsRole(UserRole::Admin);
        $doctor = Doctor::factory()->create();
        $patient = Patient::factory()->create();

        $appointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'status' => AppointmentStatus::Pending,
        ]);

        $this->getJson("/api/v1/appointments/{$appointment->id}/prescription")
            ->assertStatus(422);
    }

    public function test_reports_export_xlsx(): void
    {
        $this->actingAsRole(UserRole::Admin);

        $response = $this->get('/api/v1/reports/export?format=xlsx');

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $binary = $response->getContent();
        $this->assertStringStartsWith('PK', $binary);

        $tmp = tempnam(sys_get_temp_dir(), 'test_xlsx_');
        file_put_contents($tmp, $binary);
        try {
            $zip = new ZipArchive;
            $this->assertTrue($zip->open($tmp) === true);
            $this->assertNotFalse($zip->getFromName('xl/workbook.xml'));
            $this->assertNotFalse($zip->getFromName('xl/worksheets/sheet1.xml'));
            $zip->close();
        } finally {
            @unlink($tmp);
        }
    }

    public function test_reports_export_csv(): void
    {
        $this->actingAsRole(UserRole::Admin);

        $response = $this->get('/api/v1/reports/export?format=csv');

        $response->assertOk()
            ->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    }

    public function test_reports_export_pdf(): void
    {
        $this->actingAsRole(UserRole::Admin);

        $response = $this->get('/api/v1/reports/export?format=pdf');

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertNotEmpty($response->getContent());
    }

    public function test_receptionist_can_upload_post_consultation_leave_and_review_external_leaves(): void
    {
        Storage::fake('local');
        $sede = Location::factory()->create();
        $otherSede = Location::factory()->create();

        $receptionist = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $sede->id]);
        $otherReceptionist = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $otherSede->id]);

        $doctor = Doctor::factory()->create(['location_id' => $sede->id]);
        $empUser = User::factory()->role(UserRole::Employee)->create(['location_id' => $sede->id]);
        $patient = Patient::factory()->create(['user_id' => $empUser->id, 'location_id' => $sede->id]);
        $otherPatient = Patient::factory()->create(['location_id' => $otherSede->id]);

        // 1. Forma 1: Employee uploads an external leave from a private doctor.
        Sanctum::actingAs($empUser, ['employee']);
        $externalResponse = $this->post('/api/v1/medical-leaves', [
            'type' => 'illness',
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-12',
            'diagnosis' => 'Faringitis aguda atendida en clínica privada.',
            'external_doctor_name' => 'Dr. Ernesto Rivas (Privado)',
            'attachment' => UploadedFile::fake()->create('reposo_externo.jpg', 150, 'image/jpeg'),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.external_doctor_name', 'Dr. Ernesto Rivas (Privado)');

        $externalLeaveId = $externalResponse->json('data.id');

        // Receptionist in another sede cannot review it.
        Sanctum::actingAs($otherReceptionist, ['receptionist']);
        $this->postJson("/api/v1/medical-leaves/{$externalLeaveId}/review", [
            'status' => 'approved',
        ])->assertNotFound();

        // Receptionist in the same sede can approve/reject it (e.g. after verbal doctor authorization).
        Sanctum::actingAs($receptionist, ['receptionist']);
        $this->postJson("/api/v1/medical-leaves/{$externalLeaveId}/review", [
            'status' => 'approved',
            'review_notes' => 'Autorizado verbalmente por el médico de guardia.',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.reviewed_by', $receptionist->id)
            ->assertJsonPath('data.review_notes', 'Autorizado verbalmente por el médico de guardia.');

        // 2. Forma 2: Patient exits an internal appointment and hands handwritten leave to reception.
        $appointment = Appointment::factory()->create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'location_id' => $sede->id,
            'status' => AppointmentStatus::InProgress,
        ]);

        // Cannot upload a leave linked to an appointment that is not completed yet.
        $this->post('/api/v1/medical-leaves', [
            'patient_id' => $patient->id,
            'appointment_id' => $appointment->id,
            'type' => 'occupational',
            'start_date' => '2026-12-15',
            'end_date' => '2026-12-17',
            'diagnosis' => 'Intento antes de completar consulta.',
            'attachment' => UploadedFile::fake()->create('reposo_manuscrito.jpg', 180, 'image/jpeg'),
        ], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('appointment_id');

        $appointment->update(['status' => AppointmentStatus::Completed, 'completed_at' => now()]);

        // Receptionist cannot upload a leave for a patient outside their territorial scope.
        $this->post('/api/v1/medical-leaves', [
            'patient_id' => $otherPatient->id,
            'type' => 'illness',
            'start_date' => '2026-12-15',
            'end_date' => '2026-12-16',
            'diagnosis' => 'Fuera de sede',
            'attachment' => UploadedFile::fake()->create('fuera.pdf', 80, 'application/pdf'),
        ], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('patient_id');

        // Upload linked to the completed consultation.
        $this->post('/api/v1/medical-leaves', [
            'patient_id' => $patient->id,
            'appointment_id' => $appointment->id,
            'type' => 'occupational',
            'start_date' => '2026-12-15',
            'end_date' => '2026-12-17',
            'diagnosis' => 'Lumbalgia aguda post-consulta.',
            'attachment' => UploadedFile::fake()->create('reposo_manuscrito.jpg', 180, 'image/jpeg'),
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.appointment_id', $appointment->id)
            ->assertJsonPath('data.doctor_id', $doctor->id)
            ->assertJsonPath('data.reviewed_by', $receptionist->id);
    }
}
