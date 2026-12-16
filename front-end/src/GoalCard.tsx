import {
  Badge,
  Group,
  NativeSelect,
  Paper,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import type { Goal } from "./goal";
import type { CheckIn, GoalUpdateInput } from "./checkin";
import { count } from "./goalCheckin";
type Props = {
  goal: Goal;
  draft: GoalUpdateInput;
  prior?: NonNullable<CheckIn["goalUpdates"]>[number];
  invalid: boolean;
  change: (patch: Partial<GoalUpdateInput>) => void;
};
export function GoalCard({ goal, draft: d, prior, invalid, change }: Props) {
  const habit = goal.measureType === "HABIT_PROCESS";
  const plan = prior?.nextCount;
  const numberField = (
    label: string,
    key: "actualCount" | "nextCount" | "progress",
  ) => (
    <TextInput
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      label={label}
      required
      value={d[key] ?? ""}
      onChange={(e) =>
        change({
          [key]: e.target.value === "" ? undefined : e.target.valueAsNumber,
        })
      }
    />
  );
  return (
    <Paper
      withBorder
      radius="md"
      p="md"
      component="section"
      aria-label={goal.title}
      style={{ overflowWrap: "anywhere" }}
    >
      <Stack gap="sm">
        <Group justify="space-between">
          <Badge variant="light" color={habit ? "teal" : "arka"}>
            {habit ? "Habit" : "Outcome"}
          </Badge>
          <Text size="sm" c="dimmed">
            {habit
              ? `${goal.frequencyCount}× per ${goal.frequencyPeriod?.toLowerCase()}`
              : goal.targetValue != null
                ? `Quarter target: ${goal.targetValue}`
                : "Quarterly milestone"}
          </Text>
        </Group>
        <Title order={3}>{goal.title}</Title>
        {habit ? (
          <>
            <Text size="sm">
              {plan == null
                ? "No previous plan · not scored"
                : plan === 0
                  ? "Planned rest · not scored"
                  : `Last week’s plan: ${plan} times`}
            </Text>
            {prior?.results && (
              <Text size="sm" c="dimmed">
                {prior.results}
              </Text>
            )}
            {numberField("Actual this week", "actualCount")}
            {plan != null && plan > 0 && count(d.actualCount) && (
              <Text fw={600} size="sm" aria-live="polite">
                {d.actualCount} of {plan} ·{" "}
                {Math.min(100, Math.round((d.actualCount! * 100) / plan))}%
              </Text>
            )}
            {numberField("Next week count", "nextCount")}
            <Text size="xs" c="dimmed">
              Enter a weekly total, or 0 for a planned rest.
            </Text>
            <Textarea
              label="Notes (optional)"
              maxLength={5000}
              value={d.results}
              onChange={(e) => change({ results: e.target.value })}
            />
          </>
        ) : (
          <>
            <Text size="sm" fw={600}>
              Last week’s commitment
            </Text>
            <Text style={{ whiteSpace: "pre-wrap" }}>
              {prior?.commitment || "No previous commitment · not scored"}
            </Text>
            {prior?.commitment && (
              <NativeSelect
                label="Weekly execution"
                required
                value={d.execution ?? ""}
                onChange={(e) =>
                  change({
                    execution: e.target.value as GoalUpdateInput["execution"],
                  })
                }
                data={[
                  { value: "", label: "Did you follow through?" },
                  { value: "YES", label: "Yes" },
                  { value: "PARTIAL", label: "Partially" },
                  { value: "NO", label: "No" },
                ]}
              />
            )}
            <Textarea
              label="Outcome results"
              required
              maxLength={5000}
              value={d.results}
              onChange={(e) => change({ results: e.target.value })}
            />
            {goal.targetValue != null &&
              numberField("Cumulative progress", "progress")}
            <NativeSelect
              label="Quarter status"
              required
              value={d.quarterStatus ?? ""}
              onChange={(e) =>
                change({
                  quarterStatus: e.target
                    .value as GoalUpdateInput["quarterStatus"],
                })
              }
              data={[
                { value: "", label: "Choose status" },
                { value: "ON_TRACK", label: "On track" },
                { value: "AT_RISK", label: "At risk" },
                { value: "BEHIND", label: "Behind" },
                { value: "COMPLETE", label: "Complete" },
              ]}
            />
            <Textarea
              label="Next commitment"
              required
              maxLength={5000}
              value={d.commitment ?? ""}
              onChange={(e) => change({ commitment: e.target.value })}
            />
          </>
        )}
        {invalid && (
          <Text role="alert" c="red" size="sm">
            Complete the required fields. Use whole numbers of zero or more.
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
