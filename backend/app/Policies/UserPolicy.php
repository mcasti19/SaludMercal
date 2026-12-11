<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function view(User $user, User $target): bool
    {
        if (! $user->canManageUsers()) {
            return false;
        }

        // SuperAdmin accounts are never exposed in user listings or details.
        if ($target->isSuperAdmin()) {
            return false;
        }

        return true;
    }

    public function create(User $user): bool
    {
        return $user->canManageUsers();
    }

    public function update(User $user, User $target): bool
    {
        if (! $user->canManageUsers()) {
            return false;
        }

        // Anti-escalation: SuperAdmin accounts cannot be modified from user management.
        if ($target->isSuperAdmin()) {
            return false;
        }

        return true;
    }

    /** Logical security manages deletions, never allowing self-delete or SuperAdmin/Developer removal. */
    public function delete(User $user, User $target): bool
    {
        if (! $user->canManageUsers() || $user->is($target)) {
            return false;
        }

        if ($target->isSuperAdmin() || $target->isDeveloper()) {
            return false;
        }

        return true;
    }

    public function resetPassword(User $user, User $target): bool
    {
        // The developer's credentials are never set by anybody else.
        return ! $target->isDeveloper() && $this->update($user, $target);
    }
}
