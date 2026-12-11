<?php

namespace App\Models;

use App\Enums\MedicalReferralStatus;
use App\Enums\UserRole;
use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToLocation;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class MedicalReferral extends Model
{
    use Auditable, BelongsToLocation, HasFactory, SoftDeletes;

    protected $fillable = [
        'code',
        'patient_id',
        'beneficiary_id',
        'source_appointment_id',
        'referring_doctor_id',
        'target_specialty_id',
        'target_appointment_id',
        'location_id',
        'priority',
        'status',
        'notes',
        'created_by',
        'scheduled_by',
        'scheduled_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => MedicalReferralStatus::class,
            'scheduled_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $referral): void {
            $referral->code ??= 'REF-'.now()->format('Ymd').'-'.Str::upper(Str::random(6));
        });
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function beneficiary(): BelongsTo
    {
        return $this->belongsTo(PatientBeneficiary::class, 'beneficiary_id');
    }

    public function sourceAppointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class, 'source_appointment_id');
    }

    public function referringDoctor(): BelongsTo
    {
        return $this->belongsTo(Doctor::class, 'referring_doctor_id');
    }

    public function targetSpecialty(): BelongsTo
    {
        return $this->belongsTo(Specialty::class, 'target_specialty_id');
    }

    public function targetAppointment(): BelongsTo
    {
        return $this->belongsTo(Appointment::class, 'target_appointment_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function scheduler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'scheduled_by');
    }

    /** Referrals visible to the given user according to role and clinical scope. */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->hasRole(UserRole::Employee)) {
            return $query->whereHas('patient', fn (Builder $q) => $q->where('user_id', $user->id));
        }

        if (! $user->hasClinicalAccess()) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isSupervisoryOrAdmin() || $user->isDeveloper() || $user->hasRole(UserRole::Receptionist)) {
            return $query;
        }

        if ($user->hasRole(UserRole::Analyst)) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->hasRole(UserRole::Doctor)) {
            $doctor = $user->doctor()->with('specialties')->first();
            if (! $doctor) {
                return $query->whereRaw('1 = 0');
            }

            $specialtyIds = $doctor->specialties->pluck('id')->push($doctor->specialty_id)->unique()->values()->all();

            return $query->where(function (Builder $q) use ($doctor, $specialtyIds): void {
                $q->where('referring_doctor_id', $doctor->id)
                    ->orWhereIn('target_specialty_id', $specialtyIds);
            });
        }

        return $query->whereHas('patient', fn (Builder $q) => $q->where('user_id', $user->id));
    }
}
