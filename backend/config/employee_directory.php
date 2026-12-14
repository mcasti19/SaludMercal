<?php

/*
| Source of truth for employee identity data: the corporate read-only view `employees_mercal`
| (connection `central`, see config/database.php). It is used ONLY to read employees; every other table
| lives in the application database. Patients and users are created on demand from it by national ID and
| keep a local snapshot. The `local` driver reads the stub table `directory_employees` (development/tests).
*/
return [

    // local | database
    'driver' => env('EMPLOYEE_DIRECTORY_DRIVER', 'local'),

    // Read-only connection (see config/database.php `central`) and the view to query.
    'connection' => env('EMPLOYEE_DIRECTORY_CONNECTION', 'central'),
    'view' => env('EMPLOYEE_DIRECTORY_VIEW', 'employees_mercal'),

    /*
    | Column names of the view mapped to the fields we use. A null column means "the view does not have it"
    | and the field stays empty. When `first_name`/`last_name` are null the name is split from `full_name`
    | (format "APELLIDOS NOMBRES" or "APELLIDOS, NOMBRES").
    */
    'columns' => [
        'national_id' => 'cedula',
        'full_name' => 'full_name',
        'first_name' => null,
        'last_name' => null,
        'birth_date' => null,
        'gender' => null,
        'phone' => null,
        'email' => null,
        'job_title' => 'position',
        'department' => 'administrative_unit',
        // Text used to deduce the SaludMercal sede (e.g. "JEFATURA ESTADAL AMAZONAS").
        'sede' => 'dependence',
        // Boolean (or text such as "activo") telling whether the employee is active.
        'status' => 'is_active',
    ],

    // Text values of the status column that mean "active employee" (case-insensitive).
    'active_statuses' => ['activo', 'active', 'a', '1', 't', 'true'],

    /*
    | Central dependence texts that do not contain the name or state of one of our sedes. Keys are matched
    | normalised (lowercase, no accents, without the words "sede", "mercal", "estado") either exactly or as a
    | contained phrase; values are a location code or name. Example: 'presidencia' => 'HQ-CARACAS'.
    */
    'sede_aliases' => [
        'vargas' => 'MED-VAR',
        'distrito capital' => 'MED-CAP',
        // Central-level units, offices and managements belong to Sede Central.
        'presidencia' => 'HQ-CARACAS',
        'consultoria juridica' => 'HQ-CARACAS',
        'auditoria interna' => 'HQ-CARACAS',
        'bodega movil' => 'HQ-CARACAS',
        'gerencia' => 'HQ-CARACAS',
        'oficina' => 'HQ-CARACAS',
        'area de' => 'HQ-CARACAS',
    ],

    // Location code used when the dependence cannot be mapped at all (null = report "sede not mapped").
    'default_sede' => env('EMPLOYEE_DIRECTORY_DEFAULT_SEDE') ?: null,
];
