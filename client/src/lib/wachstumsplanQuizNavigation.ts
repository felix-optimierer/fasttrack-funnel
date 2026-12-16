import type { GrowthAnswers } from "@shared/wachstumsplan";
import type { GrowthDraft } from "./wachstumsplan";
import {
  getQuizViews,
  isQuizSingleSelectionView,
  moveQuizView,
  quizViewForField,
  validateQuizView,
  type QuizView,
} from "./wachstumsplanQuiz";

/** Immediate lock plus a short post-render cooldown: a double-click cannot skip a view. */
export function createQuizNavigationGate() {
  let locked = false;
  return {
    enter() {
      if (locked) return false;
      locked = true;
      return true;
    },
    release() {
      locked = false;
    },
    get locked() {
      return locked;
    },
  };
}
export const QUIZ_NAVIGATION_COOLDOWN_MS = 350;

export function updateQuizMultipleSelection(
  selected: readonly string[],
  value: string,
  checked: boolean,
  exclusive?: string
): string[] {
  if (!checked) return selected.filter(item => item !== value);
  if (value === exclusive) return [value];
  return [
    ...selected.filter(item => item !== exclusive && item !== value),
    value,
  ];
}

/** Called by an explicit radio click only, never by restore/render or a checkbox change. */
export function advanceQuizSelection({
  gate,
  answers,
  contact,
  current,
  key,
  value,
  busy = false,
  onAnswers,
  onErrors,
  onView,
}: {
  gate: ReturnType<typeof createQuizNavigationGate>;
  answers: Partial<GrowthAnswers>;
  contact: GrowthDraft["contact"];
  current: QuizView;
  key: keyof GrowthAnswers;
  value: GrowthAnswers[keyof GrowthAnswers] | undefined;
  busy?: boolean;
  onAnswers: (answers: Partial<GrowthAnswers>) => void;
  onErrors: (errors: Record<string, string>) => void;
  onView: (id: string) => void;
}): boolean {
  if (
    busy ||
    gate.locked ||
    !isQuizSingleSelectionView(current) ||
    current.keys[0] !== key
  )
    return false;
  const nextAnswers = { ...answers, [key]: value };
  const views = getQuizViews(nextAnswers);
  const errors = validateQuizView(nextAnswers, contact, views, current);
  onAnswers(nextAnswers);
  onErrors(errors);
  const firstKey = Object.keys(errors)[0];
  if (firstKey) {
    if (!current.keys.includes(firstKey as keyof GrowthAnswers))
      onView(quizViewForField(views, firstKey).id);
    return false;
  }
  if (!gate.enter()) return false;
  onView(moveQuizView(views, current, 1).id);
  return true;
}
