<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Patient;
use App\Models\User;

class PatientPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->role->isStaff() || ($user->isDeveloper() && $user->hasClinicalAccess());
    }

    public function view(User $user, Patient $patient): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        if ($user->isDeveloper()) {
            return $user->hasClinicalAccess();
        }

        if ($user->role === UserRole::Employee) {
            return $patient->user_id === $user->id;
        }

        if ($user->hasRole(UserRole::Receptionist)) {
            return false;
        }

        if ($user->hasRole(UserRole::Doctor)) {
            if (Patient::query()->visibleTo($user)->whereKey($patient->getKey())->exists()) {
                return true;
            }

            $doctor = $user->doctor()->with(['specialty', 'specialties'])->first();

            return $doctor !== null
                && $doctor->holdsWalkInSpecialty()
                && $user->canAccessLocation($patient->location_id);
        }

        return $user->role->isStaff() && Patient::query()->visibleTo($user)->whereKey($patient->getKey())->exists();
    }

    public function create(User $user): bool
    {
        return $user->isSupervisoryOrAdmin();
    }

    /** Manual registration is the exception for people missing from the corporate directory. */
    public function createManual(User $user): bool
    {
        return $user->isSupervisoryOrAdmin();
    }

    public function update(User $user, Patient $patient): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        if ($user->hasRole(UserRole::Admin, UserRole::AreaSupervisor, UserRole::Analyst)) {
            return $user->canAccessLocation($patient->location_id);
        }

        if ($user->hasRole(UserRole::Doctor)) {
            return $this->view($user, $patient);
        }

        return false;
    }

    public function delete(User $user, Patient $patient): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        return $user->isAdmin()
            && $user->canAccessLocation($patient->location_id);
    }
}
