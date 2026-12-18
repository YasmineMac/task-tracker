import type { MedicationEntry } from "../medicationStore/medicationTypes";

export function coffeeEditTimestamp(original: string | undefined, sameMinute: boolean, proposed: string | null) {
  return original && sameMinute ? original : proposed;
}

export function coffeeEditMetadata(original: MedicationEntry["metadata"], changes: {
  drink?: { id: string; label: string; shots?: number; quantity: number }; note?: string;
}) {
  const metadata = { ...(original ?? { source: "meds_m2_caffeine" }) };
  if (changes.drink) {
    const { id, label, shots, quantity } = changes.drink;
    Object.assign(metadata, { drinkType: id, drinkLabel: label,
      shots: shots === undefined ? null : quantity,
      servings: shots === undefined && id !== "custom" ? quantity : null });
  }
  if (changes.note !== undefined) metadata.note = changes.note.trim() || null;
  return metadata;
}

export function coffeeEditDose(
  original: Pick<MedicationEntry, "amount" | "unit"> | null,
  amount: string,
  presetChanged: boolean,
) {
  const previous = original?.amount ?? null;
  if (original && !presetChanged && amount.trim() === (previous === null ? "" : String(previous))) {
    return { amount: previous, unit: original.unit };
  }
  const parsed = Number(amount);
  return Number.isFinite(parsed) && parsed > 0 ? { amount: parsed, unit: "mg" } : null;
}
