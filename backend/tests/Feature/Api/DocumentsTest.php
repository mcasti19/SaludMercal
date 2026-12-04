<?php

namespace Tests\Feature\Api;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\MedicalLeave;
use App\Models\Patient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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
}
