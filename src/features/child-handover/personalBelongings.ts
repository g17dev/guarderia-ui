import type { EntryBelonging, PersonalCategory } from "./belongings.ts";
import { getPersonalCategory, type PersonalIconName } from "./personalBelongingCatalog.ts";
import { exactPersonalMatch, recognizePersonalWords } from "./personalBelongingRecognition.ts";
import { containsMultipleObjects, extractPersonalQuantity, mentionsMedication, normalizePersonalText, remainingDetails } from "./personalBelongingText.ts";
export { normalizePersonalText } from "./personalBelongingText.ts";

export interface PersonalBelongingInterpretation {
  categoryId: PersonalCategory;
  name: string;
  details: string;
  quantity: number;
  icon: PersonalIconName;
  originalText: string;
  recognitionStatus: "recognized" | "ambiguous" | "unknown";
  handling: "ordinary" | "medication";
  message?: string;
  returnable: boolean;
  // Compatibility names used by existing callers.
  label: string;
  category: PersonalCategory;
  recognized: boolean;
}

export function interpretPersonalBelonging(description: string): PersonalBelongingInterpretation {
  const { words, quantity } = extractPersonalQuantity(description);
  const recognition = recognizePersonalWords(words);
  const multiple = containsMultipleObjects(description, text => !!exactPersonalMatch(extractPersonalQuantity(text).words));
  const medication = mentionsMedication(description);
  const status = medication ? "unknown" : multiple ? "ambiguous" : recognition.status;
  const match = status === "recognized" ? recognition.match : undefined;
  const category = getPersonalCategory(match?.category.id ?? "generic");
  const name = match ? category.name : multiple ? description.trim() : description.slice(words[0]?.start ?? 0).trim();
  return {
    categoryId: category.id, name, details: match ? remainingDetails(description, words, match.positions) : "",
    quantity: multiple ? 1 : quantity, icon: category.icon, originalText: description, recognitionStatus: status,
    returnable: category.returnable, label: name, category: category.id, recognized: status === "recognized",
    handling: medication ? "medication" : "ordinary",
    message: medication ? "Este artículo requiere manejo especial. Utiliza el procedimiento de medicamentos de la guardería; no se registrará como pertenencia ordinaria."
      : multiple ? "Se detectaron varios objetos. Agrégalos por separado o conserva la frase como un artículo personalizado."
        : status === "ambiguous" ? "La categoría no es clara. Puedes corregirla o conservar el artículo como personalizado."
          : status === "unknown" && description.trim() ? "No reconocimos el tipo de artículo. Puedes corregirlo o agregarlo tal como lo escribiste" : undefined,
  };
}

export interface PersonalBelongingCorrection {
  label: string;
  details: string;
  quantity?: number;
  category?: PersonalCategory;
  returnable?: boolean;
}

export function createPersonalBelonging(description: string, id: string, correction?: PersonalBelongingCorrection): EntryBelonging {
  return toPersonalBelonging(interpretPersonalBelonging(description), id, correction);
}

export function toPersonalBelonging(interpretation: PersonalBelongingInterpretation, id: string, correction?: PersonalBelongingCorrection): EntryBelonging {
  if (interpretation.handling === "medication" || correction && mentionsMedication(correction.label + " " + correction.details)) {
    throw new Error("Los medicamentos requieren manejo especial y no se registran como pertenencias ordinarias.");
  }
  const categoryId = correction?.category ?? (correction ? interpretPersonalBelonging(correction.label).category : interpretation.category);
  const category = getPersonalCategory(categoryId);
  return { kind: "custom", label: correction ? correction.label.trim() : interpretation.label,
    details: correction ? correction.details.trim() : interpretation.details,
    quantity: correction?.quantity ?? interpretation.quantity, returnable: correction?.returnable ?? category.returnable,
    custom: { id, originalText: interpretation.originalText, category: category.id } };
}

export function samePersonalBelonging(a: EntryBelonging, b: EntryBelonging) {
  return normalizePersonalText(a.label) === normalizePersonalText(b.label)
    && normalizePersonalText(a.details) === normalizePersonalText(b.details) && a.returnable === b.returnable
    && (a.custom?.category ?? "generic") === (b.custom?.category ?? "generic");
}
