<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** System accounts (any role) are created from the corporate employee directory. */
class UserDirectoryTest extends TestCase
{
    use RefreshDatabase;

    private Location $central;

    protected function setUp(): void
    {
        parent::setUp();

        $this->central = Location::factory()->create(['name' => 'Sede Central', 'state' => 'Distrito Capital']);
        DB::table('directory_employees')->insert([
            ['national_id' => 'V-8702440', 'first_name' => 'Jose Felix', 'last_name' => 'Medina Estrada', 'birth_date' => null, 'gender' => null,
                'phone' => null, 'email' => null, 'job_title' => 'Analista', 'department' => 'Presidencia', 'sede' => 'Sede Central', 'is_active' => true],
            ['national_id' => 'V-14666777', 'first_name' => 'Hector', 'last_name' => 'Salas', 'birth_date' => null, 'gender' => null,
                'phone' => null, 'email' => null, 'job_title' => null, 'department' => null, 'sede' => 'Sede Central', 'is_active' => false],
        ]);
    }

    private function actAsSecurity(): User
    {
        $user = User::factory()->role(UserRole::LogicalSecurity)->create(['location_id' => $this->central->id]);
        Sanctum::actingAs($user, [UserRole::LogicalSecurity->value]);

        return $user;
    }

    public function test_lookup_prefills_the_account_and_is_restricted_to_user_managers(): void
    {
        $admin = User::factory()->role(UserRole::Admin)->create(['location_id' => $this->central->id]);
        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/users/directory-lookup', ['national_id' => '8702440'])->assertForbidden();

        $this->actAsSecurity();
        $this->postJson('/api/v1/users/directory-lookup', ['national_id' => '8702440'])
            ->assertOk()
            ->assertJsonPath('data.status', 'available')
            ->assertJsonPath('data.employee.full_name', 'Jose Felix Medina Estrada')
            ->assertJsonPath('data.employee.suggested_location.id', $this->central->id);

        $this->postJson('/api/v1/users/directory-lookup', ['national_id' => 'V-14666777'])->assertOk()->assertJsonPath('data.status', 'inactive');
        $this->postJson('/api/v1/users/directory-lookup', ['national_id' => 'V-99999999'])->assertNotFound();
        $this->assertDatabaseHas('audit_logs', ['event' => 'directory_lookup']);
    }

    public function test_account_uses_email_username_and_the_national_id_as_initial_password(): void
    {
        $this->actAsSecurity();

        $id = $this->postJson('/api/v1/users', [
            'national_id' => 'V-8702440',
            'email' => 'jmedina@mercal.gob.ve',
            'role' => UserRole::Employee->value,
        ])->assertCreated()
            ->assertJsonPath('data.username', 'jmedina')
            ->assertJsonPath('data.name', 'Jose Felix Medina Estrada')
            ->assertJsonPath('data.national_id', 'V-8702440')
            ->assertJsonPath('data.must_change_password', true)
            ->json('data.id');

        $user = User::find($id);
        $this->assertTrue(Hash::check('8702440', $user->password));
        $this->assertSame($this->central->id, $user->location_id);
        // The employee's expediente is opened and linked so the portal works.
        $this->assertSame($id, Patient::withoutGlobalScopes()->where('national_id', 'V-8702440')->value('user_id'));

        $this->postJson('/api/v1/users', ['national_id' => 'V-8702440', 'email' => 'otro@mercal.gob.ve', 'role' => 'employee'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/users', ['national_id' => 'V-14666777', 'email' => 'hsalas@mercal.gob.ve', 'role' => 'employee'])
            ->assertUnprocessable()->assertJsonPath('status', 'inactive');
    }

    public function test_the_first_password_change_must_follow_the_policy(): void
    {
        $this->actAsSecurity();
        $id = $this->postJson('/api/v1/users', ['national_id' => 'V-8702440', 'email' => 'jmedina@mercal.gob.ve', 'role' => 'receptionist', 'location_id' => $this->central->id])
            ->assertCreated()->json('data.id');

        Sanctum::actingAs(User::find($id));
        $this->postJson('/api/v1/auth/change-password', ['current_password' => '8702440', 'password' => '1234', 'password_confirmation' => '1234'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/auth/change-password', ['current_password' => '8702440', 'password' => 'Segura2026', 'password_confirmation' => 'Segura2026'])
            ->assertOk();
    }

    public function test_manual_accounts_still_require_a_policy_compliant_password(): void
    {
        $this->actAsSecurity();

        $this->postJson('/api/v1/users', ['name' => 'Manual', 'email' => 'manual@mercal.gob.ve', 'role' => 'employee', 'password' => '123'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_doctor_user_appears_in_doctors_module_for_area_supervisor_to_configure(): void
    {
        $this->actAsSecurity();
        $userId = $this->postJson('/api/v1/users', [
            'national_id' => 'V-8702440',
            'email' => 'dr.medina@mercal.gob.ve',
            'role' => UserRole::Doctor->value,
        ])->assertCreated()->json('data.id');

        $doctor = Doctor::withoutGlobalScopes()->where('user_id', $userId)->firstOrFail();
        $this->assertNull($doctor->specialty_id);
        $this->assertSame('V-8702440', $doctor->national_id);

        $supervisor = User::factory()->role(UserRole::AreaSupervisor)->create(['location_id' => $this->central->id]);
        Sanctum::actingAs($supervisor, [UserRole::AreaSupervisor->value]);

        $specialtyId = $this->postJson('/api/v1/specialties', [
            'name' => 'Cardiología',
            'description' => 'Evaluación cardiovascular',
            'requires_appointment' => true,
            'requires_referral' => true,
        ])->assertCreated()->json('data.id');

        $this->putJson("/api/v1/doctors/{$doctor->id}", [
            'specialty_ids' => [$specialtyId],
            'schedules' => [['day_of_week' => 1, 'start_time' => '08:00', 'end_time' => '12:00']],
        ])->assertOk()->assertJsonPath('data.specialty_id', $specialtyId);
    }
}
