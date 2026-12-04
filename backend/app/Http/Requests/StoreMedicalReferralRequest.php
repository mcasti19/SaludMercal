<?php

namespace App\Http\Requests;

use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\MedicalReferral;
use App\Models\Patient;
use App\Models\Specialty;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMedicalReferralRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('create', MedicalReferral::class);
    }

    public function rules(): array
    {
        return [
            'source_appointment_id' => ['nullable', 'integer', Rule::exists('appointments', 'id')->whereNull('deleted_at')],
            'patient_id' => ['required_without:source_appointment_id', 'nullable', 'integer', Rule::exists('patients', 'id')->whereNull('deleted_at')],
            'beneficiary_id' => ['nullable', 'integer', Rule::exists('patient_beneficiaries', 'id')->where('is_active', true)->whereNull('deleted_at')],
            'referring_doctor_id' => ['nullable', 'integer', Rule::exists('doctors', 'id')->whereNull('deleted_at')],
            'target_specialty_id' => ['required', 'integer', Rule::exists('specialties', 'id')->where('is_active', true)],
            'priority' => ['nullable', Rule::in(['normal', 'urgent'])],
            'notes' => ['required', 'string', 'min:5', 'max:2000'],
        ];
    }

    public function withValidator(\Illuminate\Validation\Validator $validator): void
    {
        $validator->after(function (\Illuminate\Validation\Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $targetSpecialty = Specialty::find($this->integer('target_specialty_id'));
            if ($targetSpecialty && mb_strtolower($targetSpecialty->name) === 'medicina general') {
                $validator->errors()->add(
                    'target_specialty_id',
                    'La especialidad de destino debe ser distinta a Medicina General.'
                );
            }

            $source = null;
            if ($this->filled('source_appointment_id')) {
                $source = Appointment::query()->with('specialty')->find($this->integer('source_appointment_id'));
                if ($source) {
                    if ($this->filled('patient_id') && (int) $source->patient_id !== $this->integer('patient_id')) {
                        $validator->errors()->add('source_appointment_id', 'La cita origen no pertenece al paciente indicado.');
                    }

                    if ($source->specialty && mb_strtolower($source->specialty->name) !== 'medicina general') {
                        $validator->errors()->add('source_appointment_id', 'Solo las consultas de Medicina General pueden generar referencias.');
                    }

                    $actorDoctor = $this->user()->doctor()->first();
                    if ($actorDoctor && (int) $source->doctor_id !== (int) $actorDoctor->id) {
                        $validator->errors()->add('source_appointment_id', 'Solo el médico tratante de la consulta puede emitir esta referencia.');
                    }
                }
            }

            $patientId = $this->filled('patient_id') ? $this->integer('patient_id') : $source?->patient_id;
            if ($patientId && ! Patient::query()->whereKey($patientId)->exists()) {
                $validator->errors()->add('patient_id', 'El paciente no está disponible en su sede.');
            }

            if ($this->filled('beneficiary_id') && $patientId) {
                $belongs = \App\Models\PatientBeneficiary::query()
                    ->whereKey($this->integer('beneficiary_id'))
                    ->where('patient_id', $patientId)
                    ->exists();
                if (! $belongs) {
                    $validator->errors()->add('beneficiary_id', 'El beneficiario no pertenece al paciente indicado.');
                }
            }

            if (! $this->user()->doctor()->exists()) {
                $doctorId = $this->filled('referring_doctor_id') ? $this->integer('referring_doctor_id') : $source?->doctor_id;
                $doctor = $doctorId ? Doctor::with(['specialty', 'specialties'])->find($doctorId) : null;
                if (! $doctor) {
                    $validator->errors()->add('referring_doctor_id', 'Debe indicar el médico de Medicina General que refiere.');
                } elseif (! $doctor->isGeneralMedicine()) {
                    $validator->errors()->add('referring_doctor_id', 'El médico emisor debe pertenecer a Medicina General.');
                }
            }
        });
    }
}
