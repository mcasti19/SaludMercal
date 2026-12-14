<?php

namespace App\Models;

use App\Support\PersonName;
use App\Enums\Gender;
use App\Enums\UserRole;
use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToLocation;
use App\Models\Concerns\SearchesColumns;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

class Patient extends Model
{
    use Auditable, BelongsToLocation, HasFactory, SearchesColumns, SoftDeletes;

    protected $fillable = [
        'user_id', 'national_id', 'first_name', 'last_name', 'birth_date', 'gender',
        'phone', 'email', 'department_id', 'location_id', 'job_title', 'blood_type',
        'allergies', 'emergency_contact_name', 'emergency_contact_phone', 'is_active',
        'source', 'employment_active', 'directory_synced_at',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date:Y-m-d',
            'gender' => Gender::class,
            'is_active' => 'boolean',
            'employment_active' => 'boolean',
            'directory_synced_at' => 'datetime',
        ];
    }

    /** Identity fields owned by the corporate directory: not editable by hand once imported. */
    public const DIRECTORY_FIELDS = ['national_id', 'first_name', 'last_name', 'birth_date', 'gender', 'department_id', 'job_title', 'location_id'];

    public function isFromDirectory(): bool
    {
        return $this->source === 'directory';
    }

    protected function fullName(): Attribute
    {
        return Attribute::get(fn () => "{$this->first_name} {$this->last_name}");
    }

    /** First name + first surname ("José Medina"), for compact listings. */
    protected function shortName(): Attribute
    {
        return Attribute::get(fn () => PersonName::short((string) $this->first_name, (string) $this->last_name));
    }

    /**
     * Besides patients of my sedes, a sede sees (basic data only; their clinical records keep the
     * origin sede) the patients on an active service commission to it and those it has appointments for.
     *
     * @param  list<int>  $locationIds
     */
    public function extendTerritorialScope(Builder $query, array $locationIds): void
    {
        $query->orWhereIn($this->qualifyColumn('id'), DB::table('service_commissions')
            ->select('patient_id')->whereIn('location_id', $locationIds)->whereNull('ended_at'));

        $query->orWhereIn($this->qualifyColumn('id'), DB::table('appointments')
            ->select('patient_id')->whereIn('location_id', $locationIds)->whereNull('deleted_at'));
    }

    /** Whether the patient belongs to one of the sedes the user can reach (vs. visiting on commission). */
    public function belongsToSedesOf(User $user): bool
    {
        return $user->canAccessLocation($this->location_id);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    public function medicalLeaves(): HasMany
    {
        return $this->hasMany(MedicalLeave::class);
    }

    public function medicalExams(): HasMany
    {
        return $this->hasMany(MedicalExam::class);
    }

    public function beneficiaries(): HasMany
    {
        return $this->hasMany(PatientBeneficiary::class);
    }

    public function medicalReferrals(): HasMany
    {
        return $this->hasMany(MedicalReferral::class);
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        return $query->searchColumns($term, ['national_id', 'first_name', 'last_name', 'email']);
    }

    /** Patients a given user is allowed to see. */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if (! $user->hasClinicalAccess()) {
            return $query->whereRaw('1 = 0');
        }

        if ($user->hasRole(UserRole::Doctor)) {
            $doctorId = $user->doctor()->value('id');
            if (! $doctorId) {
                return $query->whereRaw('1 = 0');
            }

            return $query->where(function (Builder $q) use ($doctorId): void {
                $q->whereHas('appointments', fn (Builder $a) => $a->where('doctor_id', $doctorId))
                    ->orWhereHas('medicalLeaves', fn (Builder $l) => $l->where('doctor_id', $doctorId))
                    ->orWhereHas('medicalReferrals', fn (Builder $r) => $r->where('referring_doctor_id', $doctorId));
            });
        }

        return $user->role->isStaff() || $user->isDeveloper() ? $query : $query->where('user_id', $user->id);
    }
}
