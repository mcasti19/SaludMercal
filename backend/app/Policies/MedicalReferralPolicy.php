<?php

namespace App\Policies;

use App\Enums\MedicalReferralStatus;
use App\Enums\UserRole;
use App\Models\MedicalReferral;
use App\Models\User;

class MedicalReferralPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasClinicalAccess() && ! $user->hasRole(UserRole::Analyst);
    }

    public function view(User $user, MedicalReferral $referral): bool
    {
        return MedicalReferral::query()->visibleTo($user)->whereKey($referral->getKey())->exists();
    }

    /** Only General Medicine doctors (or Admins/AreaSupervisors on their behalf) may emit referrals. */
    public function create(User $user): bool
    {
        if (! $user->hasClinicalAccess()) {
            return false;
        }

        if ($user->isSupervisoryOrAdmin()) {
            return true;
        }

        if ($user->hasRole(UserRole::Doctor)) {
            $doctor = $user->doctor()->with(['specialty', 'specialties'])->first();

            return $doctor !== null && $doctor->isGeneralMedicine();
        }

        return false;
    }

    public function cancel(User $user, MedicalReferral $referral): bool
    {
        if ($referral->status !== MedicalReferralStatus::Pending) {
            return false;
        }

        if ($user->hasNationalScope()) {
            return true;
        }

        if ($user->hasRole(UserRole::Admin, UserRole::AreaSupervisor, UserRole::Receptionist) && $user->canAccessLocation($referral->location_id)) {
            return true;
        }

        return $user->hasRole(UserRole::Doctor)
            && $user->doctor()->whereKey($referral->referring_doctor_id)->exists();
    }
}
