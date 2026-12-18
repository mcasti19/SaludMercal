<?php

namespace Tests\Feature\Api;

use App\Enums\MedicalLeaveStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Location;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuditLogTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_logout_and_failed_login_are_audited(): void
    {
        $location = Location::factory()->create();
        $user = User::factory()->create([
            'username' => 'audittest',
            'location_id' => $location->id,
        ]);

        // Failed login
        $this->postJson('/api/v1/auth/login', [
            'login' => 'audittest',
            'password' => 'WrongPassword123*',
        ])->assertStatus(422);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'event' => 'login_failed',
            'auditable_type' => User::class,
            'auditable_id' => $user->id,
        ]);

        // Successful login
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'login' => 'audittest',
            'password' => 'Password123*',
        ])->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'location_id' => $location->id,
            'event' => 'login',
            'auditable_type' => User::class,
            'auditable_id' => $user->id,
        ]);

        // Logout
        $token = $loginRes->json('token');
        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'event' => 'logout',
            'auditable_type' => User::class,
            'auditable_id' => $user->id,
        ]);
    }

    public function test_medical_leave_approval_and_rejection_are_audited(): void
    {
        $location = Location::factory()->create();
        $supervisor = User::factory()->create([
            'role' => UserRole::AreaSupervisor,
            'location_id' => $location->id,
        ]);
        $patient = Patient::factory()->create(['location_id' => $location->id]);

        $leaveToApprove = MedicalLeave::factory()->create([
            'patient_id' => $patient->id,
            'location_id' => $location->id,
            'status' => MedicalLeaveStatus::Pending,
        ]);

        $leaveToReject = MedicalLeave::factory()->create([
            'patient_id' => $patient->id,
            'location_id' => $location->id,
            'status' => MedicalLeaveStatus::Pending,
        ]);

        $this->actingAs($supervisor)
            ->postJson("/api/v1/medical-leaves/{$leaveToApprove->id}/review", [
                'status' => MedicalLeaveStatus::Approved->value,
                'review_notes' => 'Soporte válido',
            ])
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $supervisor->id,
            'event' => 'approved',
            'auditable_type' => MedicalLeave::class,
            'auditable_id' => $leaveToApprove->id,
        ]);

        $this->actingAs($supervisor)
            ->postJson("/api/v1/medical-leaves/{$leaveToReject->id}/review", [
                'status' => MedicalLeaveStatus::Rejected->value,
                'review_notes' => 'Documento ilegible',
            ])
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $supervisor->id,
            'event' => 'rejected',
            'auditable_type' => MedicalLeave::class,
            'auditable_id' => $leaveToReject->id,
        ]);
    }

    public function test_audit_logs_filtering_and_summary(): void
    {
        $location = Location::factory()->create();
        $superAdmin = User::factory()->create([
            'role' => UserRole::SuperAdmin,
            'location_id' => $location->id,
        ]);

        AuditLog::create([
            'user_id' => $superAdmin->id,
            'location_id' => $location->id,
            'event' => 'login',
            'auditable_type' => User::class,
            'auditable_id' => $superAdmin->id,
            'ip_address' => '127.0.0.1',
        ]);

        AuditLog::create([
            'user_id' => $superAdmin->id,
            'location_id' => $location->id,
            'event' => 'approved',
            'auditable_type' => MedicalLeave::class,
            'auditable_id' => 99,
            'ip_address' => '127.0.0.1',
        ]);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/audit-logs?event=login,logout')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/audit-logs/summary')
            ->assertOk()
            ->assertJsonPath('logins', 1)
            ->assertJsonPath('approvals_rejections', 1);
    }
}
