import type { Goal } from "./goal";
import type { GoalUpdateInput, CheckIn } from "./checkin";
export const count = (v?: number) =>
  v !== undefined && Number.isSafeInteger(v) && v >= 0 && v <= 2147483647;
export function validDraft(goal: Goal, d: GoalUpdateInput) {
  return goal.measureType === "HABIT_PROCESS"
    ? count(d.actualCount) && count(d.nextCount)
    : Boolean(
        d.execution &&
        d.quarterStatus &&
        d.results.trim() &&
        d.commitment?.trim() &&
        (goal.targetValue == null || count(d.progress)),
      );
}

export function unscored(c: CheckIn) {
  return Boolean(
    c.goalUpdates?.length &&
    c.goalUpdates.every((u) =>
      u.measureType === "HABIT_PROCESS"
        ? !u.previousCount
        : u.execution === "NA",
    ),
  );
}
