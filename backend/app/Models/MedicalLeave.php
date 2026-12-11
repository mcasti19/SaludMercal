<?php

namespace App\Models;

use App\Enums\MedicalLeaveStatus;
use App\Enums\MedicalLeaveType;
use App\Enums\UserRole;
use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToLocation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class MedicalLeave extends Model
{
    use Auditable, BelongsToLocation, HasFactory, SoftDeletes;

    protected $fillable = [
        'patient_id', 'doctor_id', 'appointment_id', 'location_id', 'external_doctor_name',
        'type', 'start_date', 'end_date', 'days', 'diagnosis',
        'status', 'attachment_path', 'reviewed_by', 'reviewed_at', 'review_notes',
    ];

    protected function casts(): array
    {
        return [
            'type' => MedicalLeaveType::class,
            'status' => MedicalLeaveStatus::class,
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'days' => 'integer',
            'reviewed_at' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function doctor(): BelongsTo
    {
        return $this->belongsTo(Doctor::class);
    }

    public function appointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** Leaves a given user is allowed to see. */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if (! $user->hasClinicalAccess()) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->hasRole(UserRole::Analyst, UserRole::Receptionist)) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->hasRole(UserRole::Employee)) {
            return $query->whereHas('patient', fn (Builder $q) => $q->where('user_id', $user->id));
        }

        if ($user->hasRole(UserRole::Doctor)) {
            $doctor = $user->doctor()->with('specialties')->first();
            if (! $doctor) {
                return $query->whereRaw('1 = 0');
            }

            $specialtyIds = $doctor->specialties->pluck('id')->push($doctor->specialty_id)->unique()->values()->all();

            // A doctor only sees leaves they are directly linked to, or leaves for patients
            // they have treated whose issuing doctor belongs to one of their specialties (or external/null).
            return $query->where(function (Builder $q) use ($doctor, $specialtyIds): void {
                $q->where('doctor_id', $doctor->id)
                    ->orWhere(function (Builder $sub) use ($doctor, $specialtyIds): void {
                        $sub->whereHas('patient.appointments', fn (Builder $a) => $a->where('doctor_id', $doctor->id))
                            ->where(function (Builder $docFilter) use ($specialtyIds): void {
                                $docFilter->whereNull('doctor_id')
                                    ->orWhereHas('doctor', fn (Builder $d) => $d->whereIn('specialty_id', $specialtyIds)
                                        ->orWhereHas('specialties', fn (Builder $s) => $s->whereIn('specialties.id', $specialtyIds)));
                            });
                    });
            });
        }

        return $query;
    }
}
