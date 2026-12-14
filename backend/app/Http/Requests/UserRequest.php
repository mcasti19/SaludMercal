<?php

namespace App\Http\Requests;

use App\Enums\UserRole;
use App\Http\Requests\Concerns\NormalizesNationalId;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserRequest extends FormRequest
{
    use NormalizesNationalId;

    public function authorize(): bool
    {
        $user = $this->route('user');

        return $user ? $this->user()->can('update', $user) : $this->user()->can('create', User::class);
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeNationalId();

        // The username is the local part of the e-mail (before "@") unless one is given explicitly.
        if (! $this->route('user') && ! $this->filled('username') && is_string($this->input('email')) && str_contains($this->input('email'), '@')) {
            $this->merge(['username' => mb_strtolower(trim(strstr($this->input('email'), '@', true)))]);
        }
    }

    private function targetIsTerritorialStaff(?User $target): bool
    {
        $role = UserRole::tryFrom((string) $this->input('role', $target?->role->value));

        return $role !== null && $role->isStaff() && $role !== UserRole::SuperAdmin;
    }

    public function rules(): array
    {
        $target = $this->route('user');
        $isCreating = ! $target;

        // Anti-escalation: only SuperAdmin can assign the SuperAdmin role.
        $allowedRoles = UserRole::values();
        if (! $this->user()->isSuperAdmin()) {
            $allowedRoles = array_values(array_diff($allowedRoles, [UserRole::SuperAdmin->value]));
        }

        // The developer account is provisioned by the seeder only.
        $allowedRoles = array_values(array_diff($allowedRoles, [UserRole::Developer->value]));

        // Only SuperAdmin or LogicalSecurity can assign LogicalSecurity role.
        if (! ($this->user()->isSuperAdmin() || $this->user()->isLogicalSecurity())) {
            $allowedRoles = array_values(array_diff($allowedRoles, [UserRole::LogicalSecurity->value]));
        }

        return [
            // Accounts created from the corporate directory: identity and initial password come from it.
            'national_id' => $isCreating
                ? ['nullable', 'string', 'regex:'.self::NATIONAL_ID_REGEX, Rule::unique('users', 'national_id')]
                : ['exclude'],
            'name' => $isCreating ? ['required_without:national_id', 'nullable', 'string', 'max:255'] : ['sometimes', 'string', 'max:255'],
            'username' => [
                $isCreating ? 'required' : 'sometimes',
                'string',
                'regex:/^[a-zA-Z0-9._-]+$/',
                'max:50',
                Rule::unique('users', 'username')->ignore($target),
            ],
            'email' => [
                $isCreating ? 'required' : 'sometimes',
                'email:rfc',
                'max:255',
                Rule::unique('users', 'email')->ignore($target),
            ],
            'role' => [
                $isCreating ? 'required' : 'sometimes',
                Rule::in($allowedRoles),
            ],
            // Territorial staff must belong to a sede, otherwise they could not be confined to one.
            'location_id' => [
                Rule::requiredIf(fn () => $this->user()->hasNationalUserScope()
                    && $this->targetIsTerritorialStaff($target)
                    && ($isCreating || $target->location_id === null || $this->exists('location_id'))),
                'nullable',
                'integer',
                'exists:locations,id',
            ],
            'is_active' => ['sometimes', 'boolean'],
            'must_change_password' => ['sometimes', 'boolean'],
            'password_expiration_months' => ['sometimes', 'integer', Rule::in([3, 6, 12])],
            'session_timeout_minutes' => ['sometimes', 'integer', Rule::in([5, 20, 30, 60])],
            'password' => [
                // Directory accounts start with the national ID as password (policy exception, forced change).
                $isCreating ? 'required_without:national_id' : 'sometimes',
                'nullable',
                'string',
                Password::min(8)->letters()->mixedCase()->numbers(),
            ],
        ];
    }
}
