<?php

namespace Tests\Feature\Api;

use App\Enums\AppointmentStatus;
use App\Enums\MedicalLeaveStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Department;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\Specialty;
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

    public function test_area_supervisor_uploads_scanned_medical_leave_manually_and_attachment_is_required(): void
    {
        Storage::fake('local');
        $this->actingAsRole(UserRole::AreaSupervisor);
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

    public function test_child_beneficiary_age_limit_25_is_optional_and_disabled_by_default(): void
    {
        $this->actingAsRole(UserRole::Admin);

        $base = [
            'national_id' => 'V-19123456',
            'first_name' => 'Pedro',
            'last_name' => 'Rojas',
            'birth_date' => '1970-05-10',
        ];

        // Default (switch off): child > 25 or without birth_date is accepted.
        $this->postJson('/api/v1/patients', $base + [
            'beneficiaries' => [[
                'first_name' => 'Luis',
                'last_name' => 'Rojas',
                'relationship' => 'hijo',
                'birth_date' => now()->subYears(28)->toDateString(),
            ]],
        ])->assertCreated();

        // With enforce_child_age_limit enabled: missing birth_date and > 25 years are rejected.
        $this->postJson('/api/v1/patients', [
            'national_id' => 'V-19123457',
            'first_name' => 'Ana',
            'last_name' => 'Perez',
            'birth_date' => '1975-05-10',
            'enforce_child_age_limit' => true,
            'beneficiaries' => [[
                'first_name' => 'Maria',
                'last_name' => 'Perez',
                'relationship' => 'hija',
            ]],
        ])->assertJsonValidationErrors('beneficiaries.0.birth_date');

        $this->postJson('/api/v1/patients', [
            'national_id' => 'V-19123458',
            'first_name' => 'Carlos',
            'last_name' => 'Mendez',
            'birth_date' => '1975-05-10',
            'enforce_child_age_limit' => true,
            'beneficiaries' => [[
                'first_name' => 'Pedro',
                'last_name' => 'Mendez',
                'relationship' => 'hijo',
                'birth_date' => now()->subYears(26)->toDateString(),
            ]],
        ])->assertJsonValidationErrors('beneficiaries.0.birth_date');

        $this->postJson('/api/v1/patients', [
            'national_id' => 'V-19123459',
            'first_name' => 'Luisa',
            'last_name' => 'Diaz',
            'birth_date' => '1980-05-10',
            'enforce_child_age_limit' => true,
            'beneficiaries' => [[
                'first_name' => 'Sofia',
                'last_name' => 'Diaz',
                'relationship' => 'hija',
                'birth_date' => now()->subYears(25)->toDateString(),
            ]],
        ])->assertCreated();
    }

    public function test_completed_appointment_medical_report_pdf_download(): void
    {
        $this->actingAsRole(UserRole::Admin);
        $doctor = Doctor::factory()->create();
        $patient = Patient::factory()->create();

        $appointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'status' => AppointmentStatus::Completed,
            'notes' => 'Paciente estable con indicaciones clínicas registradas.',
        ]);

        $response = $this->get("/api/v1/appointments/{$appointment->id}/medical-report");

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Content-Disposition', "attachment; filename=\"informe_medico_{$appointment->id}.pdf\"");

        $this->assertNotEmpty($response->getContent());
    }

    public function test_medical_report_rejected_if_appointment_not_completed(): void
    {
        $this->actingAsRole(UserRole::Admin);
        $doctor = Doctor::factory()->create();
        $patient = Patient::factory()->create();

        $appointment = Appointment::factory()->create([
            'doctor_id' => $doctor->id,
            'patient_id' => $patient->id,
            'status' => AppointmentStatus::Pending,
        ]);

        $this->getJson("/api/v1/appointments/{$appointment->id}/medical-report")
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

    public function test_area_supervisor_is_sole_approver_and_uploader_for_medical_leaves(): void
    {
        Storage::fake('local');
        $sede = Location::factory()->create();
        $otherSede = Location::factory()->create();

        $supervisor = User::factory()->role(UserRole::AreaSupervisor)->create(['location_id' => $sede->id]);
        $otherSupervisor = User::factory()->role(UserRole::AreaSupervisor)->create(['location_id' => $otherSede->id]);
        $admin = User::factory()->role(UserRole::Admin)->create(['location_id' => $sede->id]);
        $receptionist = User::factory()->role(UserRole::Receptionist)->create(['location_id' => $sede->id]);

        $doctorUser = User::factory()->role(UserRole::Doctor)->create(['location_id' => $sede->id]);
        $doctor = Doctor::factory()->create(['user_id' => $doctorUser->id, 'location_id' => $sede->id]);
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

        // Admin, Receptionist, Doctor, and out-of-sede AreaSupervisor cannot approve/reject or upload leaves.
        foreach ([$admin, $receptionist, $doctorUser] as $nonSupervisor) {
            Sanctum::actingAs($nonSupervisor);
            $this->postJson("/api/v1/medical-leaves/{$externalLeaveId}/review", ['status' => 'approved'])->assertForbidden();
            $this->post('/api/v1/medical-leaves', [
                'patient_id' => $patient->id,
                'type' => 'illness',
                'start_date' => '2026-12-15',
                'end_date' => '2026-12-16',
                'diagnosis' => 'Intento sin permiso',
                'attachment' => UploadedFile::fake()->create('sin_permiso.pdf', 80, 'application/pdf'),
            ], ['Accept' => 'application/json'])->assertForbidden();
        }

        // AreaSupervisor in another sede cannot review it.
        Sanctum::actingAs($otherSupervisor);
        $this->postJson("/api/v1/medical-leaves/{$externalLeaveId}/review", [
            'status' => 'approved',
        ])->assertNotFound();

        // AreaSupervisor in the same sede approves the external leave.
        Sanctum::actingAs($supervisor);
        $this->postJson("/api/v1/medical-leaves/{$externalLeaveId}/review", [
            'status' => 'approved',
            'review_notes' => 'Validado por Supervisor de Área.',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.reviewed_by', $supervisor->id)
            ->assertJsonPath('data.review_notes', 'Validado por Supervisor de Área.');

        // AreaSupervisor cannot delete leaves.
        $this->deleteJson("/api/v1/medical-leaves/{$externalLeaveId}")->assertForbidden();

        // 2. Forma 2: AreaSupervisor uploads scanned internal leave after completed appointment.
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

        // AreaSupervisor cannot upload a leave for a patient outside their territorial scope.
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
            ->assertJsonPath('data.reviewed_by', $supervisor->id);
    }

    public function test_reports_filter_by_month_and_year_and_aggregate_leaves_by_area_specialty_and_month(): void
    {
        $sede = Location::factory()->create();
        $this->actingAsRole(UserRole::AreaSupervisor, $sede);

        $deptLogistica = Department::factory()->create(['name' => 'Logística y Despacho']);
        $deptTalento = Department::factory()->create(['name' => 'Talento Humano']);
        $specTrauma = Specialty::factory()->create(['name' => 'Traumatología']);
        $specMedGen = Specialty::factory()->create(['name' => 'Medicina General']);

        $docTrauma = Doctor::factory()->create(['location_id' => $sede->id, 'specialty_id' => $specTrauma->id]);
        $docMedGen = Doctor::factory()->create(['location_id' => $sede->id, 'specialty_id' => $specMedGen->id]);

        $patLogistica = Patient::factory()->create(['location_id' => $sede->id, 'department_id' => $deptLogistica->id]);
        $patTalento = Patient::factory()->create(['location_id' => $sede->id, 'department_id' => $deptTalento->id]);

        $aptLogistica = Appointment::factory()->create([
            'patient_id' => $patLogistica->id,
            'doctor_id' => $docTrauma->id,
            'specialty_id' => $specTrauma->id,
            'location_id' => $sede->id,
            'scheduled_date' => '2026-03-10',
            'status' => AppointmentStatus::Completed,
        ]);

        Appointment::factory()->create([
            'patient_id' => $patTalento->id,
            'doctor_id' => $docMedGen->id,
            'specialty_id' => $specMedGen->id,
            'location_id' => $sede->id,
            'scheduled_date' => '2026-05-12',
            'status' => AppointmentStatus::Pending,
        ]);

        // March approved leave linked to appointment -> Traumatología & Logística (4 days)
        MedicalLeave::factory()->create([
            'patient_id' => $patLogistica->id,
            'doctor_id' => $docTrauma->id,
            'appointment_id' => $aptLogistica->id,
            'location_id' => $sede->id,
            'start_date' => '2026-03-10',
            'end_date' => '2026-03-13',
            'days' => 4,
            'status' => MedicalLeaveStatus::Approved,
        ]);

        // March approved external leave -> Talento Humano & Médico Externo / Particular (2 days)
        MedicalLeave::factory()->create([
            'patient_id' => $patTalento->id,
            'doctor_id' => null,
            'appointment_id' => null,
            'external_doctor_name' => 'Dr. Privado',
            'location_id' => $sede->id,
            'start_date' => '2026-03-20',
            'end_date' => '2026-03-21',
            'days' => 2,
            'status' => MedicalLeaveStatus::Approved,
        ]);

        // May approved leave linked to doctor -> Talento Humano & Medicina General (3 days)
        MedicalLeave::factory()->create([
            'patient_id' => $patTalento->id,
            'doctor_id' => $docMedGen->id,
            'appointment_id' => null,
            'location_id' => $sede->id,
            'start_date' => '2026-05-14',
            'end_date' => '2026-05-16',
            'days' => 3,
            'status' => MedicalLeaveStatus::Approved,
        ]);

        // 1. Filter by specific month and year (March 2026)
        $march = $this->getJson('/api/v1/reports/summary?year=2026&month=3')
            ->assertOk()
            ->assertJsonPath('data.range.from', '2026-03-01')
            ->assertJsonPath('data.range.to', '2026-03-31')
            ->assertJsonPath('data.range.year', 2026)
            ->assertJsonPath('data.range.month', 3)
            ->assertJsonPath('data.appointments.total', 1)
            ->assertJsonPath('data.medical_leaves.approved_in_range', 2)
            ->assertJsonPath('data.medical_leaves.approved_days_in_range', 6)
            ->json('data.medical_leaves');

        $this->assertEqualsCanonicalizing(
            ['Logística y Despacho', 'Talento Humano'],
            collect($march['by_area'])->pluck('name')->all()
        );
        $this->assertEqualsCanonicalizing(
            ['Traumatología', 'Médico Externo / Particular'],
            collect($march['by_specialty'])->pluck('name')->all()
        );
        $this->assertCount(12, $march['by_month']);
        $this->assertSame(2, $march['by_month'][2]['total_leaves']); // March = index 2
        $this->assertSame(1, $march['by_month'][4]['total_leaves']); // May = index 4

        // 2. Filter by full year (2026, all months)
        $year2026 = $this->getJson('/api/v1/reports/summary?year=2026')
            ->assertOk()
            ->assertJsonPath('data.range.from', '2026-01-01')
            ->assertJsonPath('data.range.to', '2026-12-31')
            ->assertJsonPath('data.range.month', null)
            ->assertJsonPath('data.appointments.total', 2)
            ->assertJsonPath('data.medical_leaves.approved_in_range', 3)
            ->assertJsonPath('data.medical_leaves.approved_days_in_range', 9)
            ->json('data.medical_leaves');

        $this->assertEqualsCanonicalizing(
            ['Traumatología', 'Medicina General', 'Médico Externo / Particular'],
            collect($year2026['by_specialty'])->pluck('name')->all()
        );

        // 3. Export Excel and PDF filtered by month & year
        $this->get('/api/v1/reports/export?format=xlsx&year=2026&month=3')->assertOk();
        $this->get('/api/v1/reports/export?format=pdf&year=2026&month=3')->assertOk();
    }
}
