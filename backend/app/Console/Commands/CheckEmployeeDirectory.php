<?php

namespace App\Console\Commands;

use App\Services\EmployeeDirectory\CentralEmployeeDirectory;
use App\Services\EmployeeDirectory\SedeResolver;
use App\Support\NationalId;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;
use Throwable;

/** Diagnoses the read-only connection to the corporate employee view. */
class CheckEmployeeDirectory extends Command
{
    protected $signature = 'directory:check
        {cedula? : National ID to look up (e.g. 12345678 or V-12345678)}
        {--dependences : List every distinct dependence and the sede it maps to}';

    protected $description = 'Check the connection to the corporate employee view (employees_mercal)';

    public function handle(CentralEmployeeDirectory $directory, SedeResolver $sedes): int
    {
        $this->line('Driver in use: <info>'.config('employee_directory.driver').'</info> (set EMPLOYEE_DIRECTORY_DRIVER=database to use the view)');
        $this->line('Connection: <info>'.config('employee_directory.connection').'</info>  View: <info>'.config('employee_directory.view').'</info>');

        try {
            $total = $directory->query()->count();
        } catch (Throwable $e) {
            $this->error('Could not query the view: '.$e->getMessage());
            $this->line('Check DB_CENTRAL_* in .env, network access to the server and SELECT permission on the view.');

            return self::FAILURE;
        }

        $this->info("Connection OK. Rows in the view: {$total}");
        $this->checkColumns();

        $status = $directory->column('status');
        if ($status !== null) {
            try {
                $active = $directory->query()->where($status, true)->count();
                $this->line("Active: {$active}  Inactive/other: ".($total - $active));
            } catch (Throwable) {
                $this->warn("Could not count active employees: the status column `{$status}` is not boolean.");
            }
        }

        if ($this->option('dependences')) {
            $this->listDependences($directory, $sedes);
        }

        $cedula = $this->argument('cedula');
        if (is_string($cedula) && $cedula !== '') {
            return $this->lookup($directory, $sedes, $cedula);
        }

        return self::SUCCESS;
    }

    private function checkColumns(): void
    {
        $connection = config('employee_directory.connection');
        $existing = array_map('strtolower', Schema::connection($connection)->getColumnListing(config('employee_directory.view')));

        $rows = [];
        foreach (config('employee_directory.columns') as $field => $column) {
            $rows[] = [$field, $column ?? '-', match (true) {
                $column === null => 'not provided',
                $existing === [] => '?',
                in_array(strtolower($column), $existing, true) => 'OK',
                default => 'MISSING',
            }];
        }

        $this->table(['Field', 'View column', 'Status'], $rows);
    }

    private function listDependences(CentralEmployeeDirectory $directory, SedeResolver $sedes): void
    {
        $column = $directory->column('sede');

        if ($column === null) {
            $this->warn('No sede/dependence column is configured.');

            return;
        }

        $rows = $directory->query()
            ->select("{$column} as dependence")
            ->selectRaw('count(*) as total')
            ->groupBy($column)
            ->orderBy($column)
            ->get()
            ->map(fn (object $row) => [$row->dependence, $row->total, $sedes->resolve($row->dependence)?->name ?? 'NOT MAPPED'])
            ->all();

        $this->table(['Dependence', 'Employees', 'SaludMercal sede'], $rows);
    }

    private function lookup(CentralEmployeeDirectory $directory, SedeResolver $sedes, string $cedula): int
    {
        $nationalId = NationalId::normalise($cedula);
        $record = is_string($nationalId) ? $directory->find($nationalId) : null;

        if (! $record) {
            $this->warn("No employee found with national ID {$cedula}.");

            return self::FAILURE;
        }

        $this->table(['Field', 'Value'], [
            ['National ID', $record->nationalId],
            ['Last name(s)', $record->lastName],
            ['First name(s)', $record->firstName],
            ['Job title', $record->jobTitle ?? '-'],
            ['Department', $record->department ?? '-'],
            ['Dependence', $record->sede ?? '-'],
            ['Sede (SaludMercal)', $sedes->resolve($record->sede)?->name ?? 'NOT MAPPED'],
            ['Active', $record->isActive ? 'yes' : 'no'],
        ]);

        return self::SUCCESS;
    }
}
