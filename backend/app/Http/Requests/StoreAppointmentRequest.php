<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Patient;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAppointmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', Appointment::class);
    }

    /** Employees book for themselves; staff name the patient. */
    private function targetPatientId(): int
    {
        $user = $this->user();

        if ($user->hasRole(UserRole::Employee)) {
            return (int) $user->patient()->value('id');
        }

        return (int) $this->input('patient_id');
    }

    /** Courtesy attendance is only registered by staff on behalf of the sponsoring employee. */
    private function isStaff(): bool
    {
        return ! $this->user()->hasRole(UserRole::Employee);
    }

    public function rules(): array
    {
        $courtesy = $this->boolean('is_courtesy');

        return [
            // Courtesy appointments (non-direct relatives) can only be registered by staff.
            'is_courtesy' => ['sometimes', 'boolean', function (string $attribute, mixed $value, \Closure $fail) {
                if (filter_var($value, FILTER_VALIDATE_BOOLEAN) && ! $this->isStaff()) {
                    $fail('Solo el personal autorizado puede registrar citas de cortesía.');
                }
            }],
            'courtesy_guest_name' => [Rule::requiredIf($courtesy), 'nullable', 'string', 'max:150'],
            'courtesy_guest_national_id' => [Rule::requiredIf($courtesy), 'nullable', 'string', 'max:30'],
            'courtesy_relationship' => [Rule::requiredIf($courtesy), 'nullable', 'string', 'max:80'],
            'courtesy_notes' => ['nullable', 'string', 'max:2000'],
            'patient_id' => ['nullable', 'integer', Rule::exists('patients', 'id')->whereNull('deleted_at'), function (string $attribute, mixed $value, \Closure $fail) {
                // Staff can only book patients visible to them (their sedes' or a service commission).
                if (! $this->user()->hasRole(UserRole::Employee) && ! Patient::query()->whereKey($value)->exists()) {
                    $fail('The selected patient is not available in your sede.');
                }
            }],
            // The beneficiary must be an active dependant of the patient the appointment is for.
            'beneficiary_id' => [Rule::prohibitedIf($courtesy), 'nullable', 'integer', Rule::exists('patient_beneficiaries', 'id')
                ->where('patient_id', $this->targetPatientId())
                ->where('is_active', true)
                ->whereNull('deleted_at')],
            'doctor_id' => ['required', 'integer', Rule::exists('doctors', 'id')->whereNull('deleted_at')],
            'specialty_id' => ['nullable', 'integer', Rule::exists('specialties', 'id')->where('is_active', true)],
            'location_id' => ['nullable', 'integer', Rule::exists('locations', 'id')->where('is_active', true)],
            'scheduled_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'start_time' => ['required', 'date_format:H:i'],
            'reason' => ['required', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:2000'],
            // Staff may only schedule regular appointments to fulfil a referral; otherwise the employee requests them.
            'referral_id' => [
                Rule::requiredIf(fn () => $this->isStaff() && ! $courtesy),
                'nullable', 'integer', Rule::exists('medical_referrals', 'id')->whereNull('deleted_at'),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'referral_id.required' => 'Las citas regulares las solicita el empleado; el personal solo puede agendar referencias médicas o citas de cortesía.',
        ];
    }
}
