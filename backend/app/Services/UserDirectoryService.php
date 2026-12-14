<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Doctor;
use App\Models\Location;
use App\Models\Patient;
use App\Models\User;
use App\Services\EmployeeDirectory\EmployeeDirectory;
use App\Services\EmployeeDirectory\EmployeeRecord;
use App\Services\EmployeeDirectory\SedeResolver;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

/**
 * Creates system accounts (any role) for employees of the corporate directory. The identity (name, national
 * ID) comes from the directory; the initial password is the national ID digits and must be changed on first
 * login, where the regular password policy applies. The account is linked to the employee's expediente.
 */
class UserDirectoryService
{
    public const NOT_FOUND = 'not_found';

    public const INACTIVE = 'inactive';

    public const HAS_ACCOUNT = 'has_account';

    public const AVAILABLE = 'available';

    public function __construct(
        private readonly EmployeeDirectory $directory,
        private readonly SedeResolver $sedes,
        private readonly PatientDirectoryService $patients,
    ) {}

    /**
     * What can be done with this national ID when creating an account.
     *
     * @return array{status:string, record?:EmployeeRecord, location?:?Location, user?:User}
     */
    public function lookup(User $actor, string $nationalId): array
    {
        $result = $this->resolve($nationalId);

        AuditLog::create([
            'user_id' => $actor->id,
            'location_id' => $actor->location_id,
            'event' => 'directory_lookup',
            'auditable_type' => EmployeeRecord::class,
            'auditable_id' => 0,
            'new_values' => ['national_id' => $nationalId, 'purpose' => 'user_account', 'result' => $result['status']],
            'ip_address' => request()?->ip(),
        ]);

        return $result;
    }

    /**
     * Creates the account of a directory employee from the validated user data.
     *
     * @param  array<string, mixed>  $data  Must include `national_id`.
     */
    public function create(array $data): User
    {
        $result = $this->resolve((string) $data['national_id']);

        if ($result['status'] !== self::AVAILABLE) {
            throw new HttpResponseException(response()->json(
                ['message' => $this->message($result['status']), 'status' => $result['status']],
                $result['status'] === self::NOT_FOUND ? 404 : 422,
            ));
        }

        /** @var EmployeeRecord $record */
        $record = $result['record'];

        $data['national_id'] = $record->nationalId;
        $data['name'] = trim($record->firstName.' '.$record->lastName);
        $data['location_id'] ??= $result['location']?->id;
        $data['password'] = self::initialPassword($record->nationalId);
        $data['must_change_password'] = true;

        return DB::transaction(function () use ($data, $record, $result): User {
            $user = User::create($data);
            $this->linkPatient($user, $record, $result['location'] ?? null);
            if ($user->role === UserRole::Doctor) {
                self::ensureDoctorProfile($user, $record->firstName, $record->lastName);
            }

            return $user;
        });
    }

    /** Creates or links the Doctor profile when an account has the doctor role (specialties added later). */
    public static function ensureDoctorProfile(User $user, ?string $firstName = null, ?string $lastName = null): void
    {
        if ($user->role !== UserRole::Doctor) {
            return;
        }

        $existing = Doctor::withoutGlobalScopes()->where('user_id', $user->id)->first()
            ?? ($user->national_id ? Doctor::withoutGlobalScopes()->where('national_id', $user->national_id)->first() : null);

        if ($existing) {
            if ($existing->user_id === null) {
                $existing->update(['user_id' => $user->id]);
            }

            return;
        }

        if ($firstName === null || $lastName === null) {
            $parts = preg_split('/\s+/', trim($user->name), 2) ?: [$user->name];
            $firstName ??= $parts[0] ?? $user->name;
            $lastName ??= $parts[1] ?? $firstName;
        }

        $doctor = new Doctor([
            'user_id' => $user->id,
            'national_id' => $user->national_id,
            'first_name' => mb_substr($firstName, 0, 100),
            'last_name' => mb_substr($lastName, 0, 100),
            'email' => $user->email,
            'location_id' => $user->location_id,
            'specialty_id' => null,
            'is_active' => (bool) $user->is_active,
        ]);
        $doctor->keepLocation = true;
        $doctor->save();
    }

    /** Initial password: the national ID digits (exception to the policy, forced to change on first login). */
    public static function initialPassword(string $nationalId): string
    {
        return (string) preg_replace('/\D/', '', $nationalId);
    }

    /** @return array{status:string, record?:EmployeeRecord, location?:?Location, user?:User} */
    private function resolve(string $nationalId): array
    {
        $record = $this->directory->find($nationalId);

        if (! $record) {
            return ['status' => self::NOT_FOUND];
        }

        $existing = User::query()->where('national_id', $record->nationalId)->first()
            ?? Patient::withoutGlobalScopes()->where('national_id', $record->nationalId)->whereNotNull('user_id')->first()?->user;

        if ($existing) {
            return ['status' => self::HAS_ACCOUNT, 'record' => $record, 'user' => $existing];
        }

        $location = $this->sedes->resolve($record->sede);

        if (! $record->isActive) {
            return ['status' => self::INACTIVE, 'record' => $record, 'location' => $location];
        }

        return ['status' => self::AVAILABLE, 'record' => $record, 'location' => $location];
    }

    /** Links the existing expediente or, for the employee role, opens it so the portal works from day one. */
    private function linkPatient(User $user, EmployeeRecord $record, ?Location $location): void
    {
        $patient = Patient::withoutGlobalScopes()->where('national_id', $record->nationalId)->first();

        if ($patient) {
            $patient->user_id ??= $user->id;
            $patient->save();

            return;
        }

        if ($user->role === UserRole::Employee && $location !== null) {
            // import() links the account by national ID.
            $this->patients->import($record, $location);
        }
    }

    public function message(string $status): string
    {
        return match ($status) {
            self::NOT_FOUND => 'No employee was found with that national ID in the corporate directory.',
            self::INACTIVE => 'The employee is not active in the corporate directory.',
            self::HAS_ACCOUNT => 'The employee already has a system account.',
            default => 'The account can be created.',
        };
    }
}
