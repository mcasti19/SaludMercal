<?php

namespace App\Http\Resources;

use App\Models\MedicalReferral;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin MedicalReferral */
class MedicalReferralResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'patient_id' => $this->patient_id,
            'beneficiary_id' => $this->beneficiary_id,
            'source_appointment_id' => $this->source_appointment_id,
            'referring_doctor_id' => $this->referring_doctor_id,
            'target_specialty_id' => $this->target_specialty_id,
            'target_appointment_id' => $this->target_appointment_id,
            'location_id' => $this->location_id,
            'priority' => $this->priority,
            'status' => $this->status->value,
            'notes' => $this->notes,
            'patient' => new PatientResource($this->whenLoaded('patient')),
            'beneficiary' => new PatientBeneficiaryResource($this->whenLoaded('beneficiary')),
            'referring_doctor' => new DoctorResource($this->whenLoaded('referringDoctor')),
            'target_specialty' => new CatalogResource($this->whenLoaded('targetSpecialty')),
            'target_appointment' => new AppointmentResource($this->whenLoaded('targetAppointment')),
            'scheduled_at' => $this->scheduled_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
