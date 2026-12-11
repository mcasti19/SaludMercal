<?php

namespace App\Policies;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\User;

class AppointmentPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasClinicalAccess() && ! $user->hasRole(UserRole::Analyst);
    }

    public function view(User $user, Appointment $appointment): bool
    {
        if ($user->hasRole(UserRole::Analyst)) {
            return false;
        }

        return Appointment::query()->visibleTo($user)->whereKey($appointment->getKey())->exists();
    }

    public function create(User $user): bool
    {
        return $user->hasRole(UserRole::SuperAdmin, UserRole::Admin, UserRole::AreaSupervisor, UserRole::Receptionist, UserRole::Employee);
    }

    public function reschedule(User $user, Appointment $appointment): bool
    {
        if ($this->isOwner($user, $appointment) || $user->hasNationalScope()) {
            return true;
        }

        return $user->hasRole(UserRole::Admin, UserRole::AreaSupervisor, UserRole::Receptionist)
            && $user->canAccessLocation($appointment->location_id);
    }

    /**
     * Whether the user may move the appointment to the given status.
     */
    public function transition(User $user, Appointment $appointment, AppointmentStatus $target): bool
    {
        if ($user->role->isStaff() && ! $user->canAccessLocation($appointment->location_id)) {
            return false;
        }

        return match ($user->role) {
            UserRole::SuperAdmin, UserRole::Admin, UserRole::AreaSupervisor, UserRole::Receptionist => true,
            UserRole::Doctor => $this->isAssignedDoctor($user, $appointment)
                && in_array($target, [AppointmentStatus::InProgress, AppointmentStatus::Completed, AppointmentStatus::NoShow], true),
            UserRole::Employee => $target === AppointmentStatus::Cancelled && $this->isOwner($user, $appointment),
            UserRole::Analyst, UserRole::LogicalSecurity, UserRole::Developer => false,
        };
    }

    public function recordWalkIn(User $user): bool
    {
        if (! $user->hasRole(UserRole::Doctor)) {
            return false;
        }

        $doctor = $user->doctor()->with(['specialty', 'specialties'])->first();

        return $doctor !== null && $doctor->holdsWalkInSpecialty();
    }

    public function delete(User $user, Appointment $appointment): bool
    {
        if ($user->hasNationalScope()) {
            return true;
        }

        return $user->isAdmin()
            && $user->canAccessLocation($appointment->location_id);
    }

    private function isOwner(User $user, Appointment $appointment): bool
    {
        return Patient::query()->whereKey($appointment->patient_id)->where('user_id', $user->id)->exists();
    }

    private function isAssignedDoctor(User $user, Appointment $appointment): bool
    {
        return Doctor::query()->whereKey($appointment->doctor_id)->where('user_id', $user->id)->exists();
    }
}
