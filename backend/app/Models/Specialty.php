<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Specialty extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'description', 'requires_referral', 'requires_appointment', 'is_active'];

    protected function casts(): array
    {
        return [
            'requires_referral' => 'boolean',
            'requires_appointment' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    /** Doctors that hold this specialty (among possibly several). */
    public function doctors(): BelongsToMany
    {
        return $this->belongsToMany(Doctor::class, 'doctor_specialty');
    }

    /** Doctors whose primary specialty is this one. */
    public function primaryDoctors(): HasMany
    {
        return $this->hasMany(Doctor::class);
    }

    public function medicalExams(): HasMany
    {
        return $this->hasMany(MedicalExam::class);
    }

    public function medicalReferrals(): HasMany
    {
        return $this->hasMany(MedicalReferral::class, 'target_specialty_id');
    }
}
