<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\MedicalExam;
use App\Models\User;

class MedicalExamPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasClinicalAccess()
            && ! $user->hasRole(UserRole::Analyst, UserRole::Receptionist);
    }

    public function view(User $user, MedicalExam $exam): bool
    {
        if (! $this->viewAny($user)) {
            return false;
        }

        return MedicalExam::query()->visibleTo($user)->whereKey($exam->getKey())->exists();
    }

    /** Clinical and supervisory staff upload exams; employees only consult their own. */
    public function create(User $user): bool
    {
        return $user->hasRole(
            UserRole::SuperAdmin,
            UserRole::Admin,
            UserRole::AreaSupervisor,
            UserRole::Doctor,
        );
    }

    public function delete(User $user, MedicalExam $exam): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        return $user->isAdmin()
            && $user->canAccessLocation($exam->location_id);
    }
}

