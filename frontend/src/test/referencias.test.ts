import { describe, expect, it } from "vitest";
import { referenciaSchema } from "@/lib/schemas";
import { mapApiReferral } from "@/modules/citas/referencias/referencias.store";

describe("referenciaSchema", () => {
  it("validates a complete referral form", () => {
    expect(
      referenciaSchema.safeParse({
        targetSpecialtyId: "2",
        priority: "urgent",
        notes: "Paciente con hipertensión limítrofe requiere evaluación cardiológica.",
      }).success,
    ).toBe(true);
  });

  it("rejects missing specialty or short clinical note", () => {
    expect(
      referenciaSchema.safeParse({
        targetSpecialtyId: "",
        priority: "normal",
        notes: "Nota válida de prueba",
      }).success,
    ).toBe(false);

    expect(
      referenciaSchema.safeParse({
        targetSpecialtyId: "2",
        priority: "normal",
        notes: "abc",
      }).success,
    ).toBe(false);
  });
});

describe("mapApiReferral", () => {
  it("maps API payload to UI model", () => {
    const mapped = mapApiReferral({
      id: 10,
      code: "REF-20261204-ABCDEF",
      patient_id: 5,
      referring_doctor_id: 1,
      target_specialty_id: 2,
      priority: "urgent",
      status: "pending",
      notes: "Evaluación cardiológica prioritaria.",
      created_at: "2026-12-04T15:00:00Z",
      target_specialty: { id: 2, name: "Cardiología" },
    });

    expect(mapped).toMatchObject({
      id: "10",
      codigo: "REF-20261204-ABCDEF",
      especialidadDestinoNombre: "Cardiología",
      prioridad: "urgent",
      estado: "PENDIENTE",
    });
  });
});
