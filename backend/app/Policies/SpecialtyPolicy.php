<?php

namespace App\Policies;

use App\Models\User;

/**
 * Specialties are managed by Area Supervisors, Admins and SuperAdmin;
 * everyone authenticated can read them.
 */
class SpecialtyPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user): bool
    {
        return true;
    }

    public function create(User $user): bool
    {
        return $user->isSupervisoryOrAdmin();
    }

    public function update(User $user): bool
    {
        return $user->isSupervisoryOrAdmin();
    }

    public function delete(User $user): bool
    {
        return $user->isSuperAdmin();
    }
}
