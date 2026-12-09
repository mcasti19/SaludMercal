<?php

namespace App\Http\Requests;

use App\Enums\MedicalLeaveType;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\MedicalLeave;
use App\Models\Patient;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMedicalLeaveRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', MedicalLeave::class);
    }

    public function rules(): array
    {
        return [
            'patient_id' => ['nullable', 'integer', Rule::exists('patients', 'id')->whereNull('deleted_at'), function (string $attribute, mixed $value, \Closure $fail): void {
                if ($value !== null && ! $this->user()->hasRole(UserRole::Employee) && ! Patient::query()->whereKey($value)->exists()) {
                    $fail('El paciente seleccionado no está disponible en su sede.');
                }
            }],
            'doctor_id' => ['nullable', 'integer', Rule::exists('doctors', 'id')->whereNull('deleted_at')],
            'appointment_id' => ['nullable', 'integer', Rule::exists('appointments', 'id')->whereNull('deleted_at'), function (string $attribute, mixed $value, \Closure $fail): void {
                if ($value !== null && ! Appointment::query()->whereKey($value)->exists()) {
                    $fail('La cita seleccionada no está disponible en su sede.');
                }
            }],
            'external_doctor_name' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::enum(MedicalLeaveType::class)],
            'start_date' => ['required', 'date_format:Y-m-d'],
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'diagnosis' => ['required', 'string', 'max:2000'],
            'attachment' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:10240'],
        ];
    }
}
