"use client";

import { create } from "zustand";
import {
  apiCancelMedicalReferral,
  apiCreateMedicalReferral,
  apiGetMedicalReferrals,
  ApiMedicalReferral,
} from "@/lib/api";
import { ReferenciaEstado, ReferenciaMedica } from "@/types";

const STATUS_MAP: Record<ApiMedicalReferral["status"], ReferenciaEstado> = {
  pending: "PENDIENTE",
  scheduled: "AGENDADA",
  cancelled: "CANCELADA",
};

export function mapApiReferral(r: ApiMedicalReferral): ReferenciaMedica {
  return {
    id: String(r.id),
    codigo: r.code,
    pacienteId: String(r.patient_id),
    pacienteNombre: r.patient ? `${r.patient.first_name} ${r.patient.last_name}` : "Paciente",
    pacienteCedula: r.patient?.national_id ?? "",
    beneficiaryId: r.beneficiary_id ? String(r.beneficiary_id) : undefined,
    beneficiaryNombre: r.beneficiary
      ? `${r.beneficiary.first_name} ${r.beneficiary.last_name} (${r.beneficiary.relationship_label ?? r.beneficiary.relationship})`
      : undefined,
    citaOrigenId: r.source_appointment_id ? String(r.source_appointment_id) : undefined,
    medicoEmisorId: String(r.referring_doctor_id),
    medicoEmisorNombre: r.referring_doctor
      ? `Dr. ${r.referring_doctor.first_name} ${r.referring_doctor.last_name}`
      : "Medicina General",
    especialidadDestinoId: String(r.target_specialty_id),
    especialidadDestinoNombre: r.target_specialty?.name ?? "Especialidad",
    citaDestinoId: r.target_appointment_id ? String(r.target_appointment_id) : undefined,
    prioridad: r.priority,
    estado: STATUS_MAP[r.status] ?? "PENDIENTE",
    notas: r.notes,
    agendadaEn: r.scheduled_at ?? undefined,
    creadoEn: r.created_at,
  };
}

interface ReferenciasState {
  referencias: ReferenciaMedica[];
  isLoading: boolean;
  error: string | null;
  fetchReferencias: (params?: { status?: "pending" | "scheduled" | "cancelled"; patient_id?: string }) => Promise<void>;
  addReferencia: (payload: {
    pacienteId?: string;
    beneficiaryId?: string;
    citaOrigenId?: string;
    medicoEmisorId?: string;
    targetSpecialtyId: string;
    priority: "normal" | "urgent";
    notes: string;
  }) => Promise<boolean>;
  cancelReferencia: (id: string) => Promise<boolean>;
}

export const useReferenciasStore = create<ReferenciasState>()((set) => ({
  referencias: [],
  isLoading: false,
  error: null,

  fetchReferencias: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const list = await apiGetMedicalReferrals(params);
      set({ referencias: list.map(mapApiReferral), isLoading: false });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : "Error al cargar referencias médicas",
      });
    }
  },

  addReferencia: async (payload) => {
    set({ error: null });
    try {
      const created = mapApiReferral(
        await apiCreateMedicalReferral({
          patient_id: payload.pacienteId ? parseInt(payload.pacienteId, 10) : undefined,
          beneficiary_id: payload.beneficiaryId ? parseInt(payload.beneficiaryId, 10) : null,
          source_appointment_id: payload.citaOrigenId ? parseInt(payload.citaOrigenId, 10) : undefined,
          referring_doctor_id: payload.medicoEmisorId ? parseInt(payload.medicoEmisorId, 10) : undefined,
          target_specialty_id: parseInt(payload.targetSpecialtyId, 10),
          priority: payload.priority,
          notes: payload.notes,
        }),
      );
      set((state) => ({ referencias: [created, ...state.referencias] }));
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "No se pudo emitir la referencia médica" });
      return false;
    }
  },

  cancelReferencia: async (id) => {
    set({ error: null });
    try {
      const updated = mapApiReferral(await apiCancelMedicalReferral(id));
      set((state) => ({
        referencias: state.referencias.map((r) => (r.id === id ? updated : r)),
      }));
      return true;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : "No se pudo cancelar la referencia" });
      return false;
    }
  },
}));
