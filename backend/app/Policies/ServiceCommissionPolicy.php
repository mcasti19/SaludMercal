<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\ServiceCommission;
use App\Models\User;

class ServiceCommissionPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isSupervisoryOrAdmin() || $user->hasRole(UserRole::Doctor, UserRole::Analyst);
    }

    /** Area supervisor (or the sede admin) of the destination sede registers the commission. */
    public function create(User $user): bool
    {
        return $user->hasRole(UserRole::AreaSupervisor, UserRole::Admin) && $user->location_id !== null;
    }

    /** Closed by the destination's supervisor/admin or by the origin sede's supervisor/admin. */
    public function end(User $user, ServiceCommission $commission): bool
    {
        if (! $user->hasRole(UserRole::AreaSupervisor, UserRole::Admin)) {
            return false;
        }

        return $user->canAccessLocation($commission->location_id)
            || ($user->isSupervisoryOrAdmin() && $user->canAccessLocation($commission->patient->location_id));
    }
}
