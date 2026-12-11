<?php

namespace App\Policies;

use App\Enums\MedicalLeaveStatus;
use App\Enums\UserRole;
use App\Models\MedicalLeave;
use App\Models\Patient;
use App\Models\User;

class MedicalLeavePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasClinicalAccess()
            && ! $user->hasRole(UserRole::Analyst, UserRole::Receptionist);
    }

    public function view(User $user, MedicalLeave $leave): bool
    {
        if (! $this->viewAny($user)) {
            return false;
        }

        return MedicalLeave::query()->visibleTo($user)->whereKey($leave->getKey())->exists();
    }

    /** Only AreaSupervisor (internal scanned leaves) and Employee (external portal leaves) upload medical leaves. */
    public function create(User $user): bool
    {
        return $user->hasRole(UserRole::AreaSupervisor, UserRole::Employee);
    }

    /** AreaSupervisor is the sole role authorized to approve or reject medical leaves. */
    public function review(User $user, MedicalLeave $leave): bool
    {
        return $user->hasRole(UserRole::AreaSupervisor)
            && $user->canAccessLocation($leave->location_id);
    }

    public function delete(User $user, MedicalLeave $leave): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        if ($user->isAdmin() && $user->canAccessLocation($leave->location_id)) {
            return true;
        }

        return $leave->status === MedicalLeaveStatus::Pending
            && Patient::query()->whereKey($leave->patient_id)->where('user_id', $user->id)->exists();
    }
}
