<?php

namespace App\Services\EmployeeDirectory;

use App\Support\PersonName;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Reads the corporate view (read-only connection, employee identity data only). Column names come from
 * config/employee_directory.php. The ID is matched as digits, with and without the nationality prefix,
 * since the central source may store "12345678", "V12345678" or "V-12345678".
 */
class CentralEmployeeDirectory implements EmployeeDirectory
{
    public function find(string $nationalId): ?EmployeeRecord
    {
        $digits = (string) preg_replace('/\D/', '', $nationalId);

        if ($digits === '') {
            return null;
        }

        $letter = preg_match('/^[VE]/i', $nationalId) ? strtoupper($nationalId[0]) : 'V';

        $row = $this->query()
            ->whereIn($this->column('national_id'), array_values(array_unique([$nationalId, $digits, $letter.$digits, $letter.'-'.$digits])))
            ->first();

        return $row ? $this->toRecord($letter.'-'.$digits, $row) : null;
    }

    public function ownedPatientFields(): array
    {
        $hasName = $this->column('full_name') !== null;
        $sources = [
            'national_id' => $this->column('national_id') !== null,
            'first_name' => $hasName || $this->column('first_name') !== null,
            'last_name' => $hasName || $this->column('last_name') !== null,
            'birth_date' => $this->column('birth_date') !== null,
            'gender' => $this->column('gender') !== null,
            'department_id' => $this->column('department') !== null,
            'job_title' => $this->column('job_title') !== null,
            'location_id' => $this->column('sede') !== null,
        ];

        return array_keys(array_filter($sources));
    }

    /** The view as a query builder on the read-only connection. */
    public function query(): Builder
    {
        return DB::connection(config('employee_directory.connection'))->table(config('employee_directory.view'));
    }

    public function column(string $field): ?string
    {
        return config("employee_directory.columns.{$field}");
    }

    private function toRecord(string $nationalId, object $row): EmployeeRecord
    {
        $get = function (string $field) use ($row): ?string {
            $column = $this->column($field);
            $value = $column !== null ? ($row->{$column} ?? null) : null;

            return is_scalar($value) && trim((string) $value) !== '' ? trim((string) $value) : null;
        };

        $firstName = $get('first_name');
        $lastName = $get('last_name');

        if ($firstName === null || $lastName === null) {
            $split = PersonName::split((string) $get('full_name'));
            $firstName ??= $split['first_name'];
            $lastName ??= $split['last_name'];
        }

        $statusColumn = $this->column('status');

        return new EmployeeRecord(
            nationalId: $nationalId,
            firstName: $firstName,
            lastName: $lastName,
            birthDate: $get('birth_date') ? substr((string) $get('birth_date'), 0, 10) : null,
            gender: $this->normaliseGender($get('gender')),
            phone: $get('phone'),
            email: $get('email') ? mb_strtolower((string) $get('email')) : null,
            jobTitle: $get('job_title'),
            department: $get('department'),
            sede: $get('sede'),
            isActive: $this->isActive($statusColumn !== null ? ($row->{$statusColumn} ?? null) : null),
        );
    }

    /** Booleans are taken as they are; text is compared with the configured active values; null means unknown (active). */
    private function isActive(mixed $value): bool
    {
        if ($value === null || $value === '') {
            return true;
        }

        if (is_bool($value)) {
            return $value;
        }

        return in_array(mb_strtolower(trim((string) $value)), config('employee_directory.active_statuses'), true);
    }

    private function normaliseGender(?string $value): ?string
    {
        return match (mb_strtolower((string) $value)) {
            'm', 'masculino', 'male', 'h', 'hombre' => 'male',
            'f', 'femenino', 'female', 'mujer' => 'female',
            '' => null,
            default => 'other',
        };
    }
}
