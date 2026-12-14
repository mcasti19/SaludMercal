<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SuperAdminVisibilityTest extends TestCase
{
    use RefreshDatabase;

    public function test_logical_security_cannot_see_superadmin_in_users_list(): void
    {
        $superAdmin = User::factory()->role(UserRole::SuperAdmin)->create([
            'name' => 'Moisés SuperAdmin',
            'username' => 'moicastillo',
        ]);
        $logicalSecurity = $this->actingAsRole(UserRole::LogicalSecurity);

        $response = $this->getJson('/api/v1/users')->assertOk();

        $ids = collect($response->json('data'))->pluck('id');
        $this->assertFalse($ids->contains($superAdmin->id));
        $this->assertTrue($ids->contains($logicalSecurity->id));
    }

    public function test_logical_security_querying_role_super_admin_returns_empty(): void
    {
        User::factory()->role(UserRole::SuperAdmin)->create();
        $this->actingAsRole(UserRole::LogicalSecurity);

        $response = $this->getJson('/api/v1/users?role=super_admin')->assertOk();

        $this->assertEmpty($response->json('data'));
    }

    public function test_logical_security_cannot_view_update_or_delete_superadmin_detail(): void
    {
        $superAdmin = User::factory()->role(UserRole::SuperAdmin)->create();
        $this->actingAsRole(UserRole::LogicalSecurity);

        $this->getJson("/api/v1/users/{$superAdmin->id}")->assertForbidden();
        $this->patchJson("/api/v1/users/{$superAdmin->id}", ['name' => 'Hack'])->assertForbidden();
        $this->deleteJson("/api/v1/users/{$superAdmin->id}")->assertForbidden();
    }

    public function test_superadmin_can_manage_users_while_other_non_security_roles_cannot(): void
    {
        $target = User::factory()->role(UserRole::Employee)->create();

        $this->actingAsRole(UserRole::SuperAdmin);
        $this->getJson('/api/v1/users')->assertOk();
        $this->getJson("/api/v1/users/{$target->id}")->assertOk();
        $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => false])->assertOk();

        foreach ([
            UserRole::Admin,
            UserRole::AreaSupervisor,
            UserRole::Analyst,
            UserRole::Receptionist,
            UserRole::Doctor,
            UserRole::Employee,
        ] as $role) {
            $this->actingAsRole($role);

            $this->getJson('/api/v1/users')->assertForbidden();
            $this->getJson("/api/v1/users/{$target->id}")->assertForbidden();
            $this->postJson('/api/v1/users', [])->assertForbidden();
            $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => false])->assertForbidden();
            $this->deleteJson("/api/v1/users/{$target->id}")->assertForbidden();
        }
    }
}
