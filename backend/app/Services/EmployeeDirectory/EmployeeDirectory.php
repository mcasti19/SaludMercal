<?php

namespace App\Services\EmployeeDirectory;

interface EmployeeDirectory
{
    /** Finds an employee by normalised national ID (V-12345678). */
    public function find(string $nationalId): ?EmployeeRecord;

    /**
     * Patient fields supplied by this directory: read-only on imported patients. Fields the directory
     * does not provide (e.g. birth date) stay editable so they can be completed locally.
     *
     * @return list<string>
     */
    public function ownedPatientFields(): array;
}
