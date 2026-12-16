import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Group,
  Radio,
  Stack,
  Text,
  Textarea,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { IconStar, IconStarFilled } from "@tabler/icons-react";
import { useForm } from "@mantine/form";
import { useNavigate } from "@tanstack/react-router";
import { useCreateCheckIn, useCheckIns } from "./lib/checkins";
import { useGoals } from "./lib/goals";
import { ApiError } from "./lib/api";
import { GoalCard } from "./GoalCard";
import { validDraft } from "./goalCheckin";
import type { GoalUpdateInput } from "./checkin";

type FormValues = {
  completedGoal: "" | "yes" | "no";
  rating: number;
  results: string;
  commitments: string;
  wins: string;
  frictions: string;
};

// Match the server's Saturday boundary in Central time, even across DST.
function reportingContext(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 1) % 7) - 7);
  return {
    previousStart: day.toISOString().slice(0, 10),
    year: parts.year,
    quarter: Math.ceil(+parts.month / 3),
  };
}

export default function WeeklyCheckIn() {
  const [submitted, setSubmitted] = useState(false);
  const [updates, setUpdates] = useState<Record<string, GoalUpdateInput>>({});
  const [invalid, setInvalid] = useState(false);
  const createCheckIn = useCreateCheckIn();
  const goals = useGoals(true);
  const checkIns = useCheckIns(true);
  const { previousStart, year, quarter } = reportingContext(new Date());
  const previousWeek = checkIns.data?.find(
    (c) => c.reportingWeekStart?.slice(0, 10) === previousStart,
  );
  const previousGoalUpdates = previousWeek?.goalUpdates ?? [];
  const activeGoals = goals.data?.filter((g) => {
    if (g.status !== "ACTIVE" || g.type !== "QUARTERLY") return false;
    if (!g.dueDate) return true;
    return (
      g.dueDate.slice(0, 4) === year &&
      Math.ceil(Number(g.dueDate.slice(5, 7)) / 3) === quarter
    );
  });
  const navigate = useNavigate();
  const blocked =
    goals.isLoading || goals.isError || checkIns.isLoading || checkIns.isError;
  const cards = (activeGoals ?? []).map((goal) => {
    const prior = previousGoalUpdates.find((p) => p.goalId === goal.id);
    const count = goal.frequencyCount ?? undefined;
    const defaultPlan =
      goal.frequencyPeriod === "WEEK"
        ? count
        : goal.frequencyPeriod === "DAY" && count
          ? count * 7
          : undefined;
    const draft: GoalUpdateInput = updates[goal.id] ?? {
      goalId: goal.id,
      measureType: goal.measureType,
      results: "",
      ...(goal.measureType === "HABIT_PROCESS"
        ? { nextCount: defaultPlan }
        : {
            execution: prior?.commitment ? undefined : "NA",
            progress:
              goal.targetValue != null
                ? (prior?.progress ?? goal.currentValue)
                : undefined,
          }),
    };
    return { goal, prior, draft };
  });
  const structured = cards.length > 0;

  const form = useForm<FormValues>({
    initialValues: {
      completedGoal: "",
      rating: 0,
      results: "",
      commitments: "",
      wins: "",
      frictions: "",
    },
    validate: {
      completedGoal: (value) =>
        structured || value ? null : "Let us know if you completed your goal.",
      results: (v) => (structured || v.trim() ? null : "Results are required"),
      commitments: (v) =>
        structured || v.trim() ? null : "Commitments are required",
      wins: (v) => (v.trim() ? null : "This field is required"),
      frictions: (v) => (v.trim() ? null : "This field is required"),
      rating: (v) => (v >= 1 && v <= 5 ? null : "Rating is required"),
    },
  });

  function handleSubmit(values: FormValues) {
    if (blocked) return;
    const scored: boolean[] = [];
    const summaries: string[] = [];
    const plans: string[] = [];
    for (const { goal, prior, draft: d } of cards) {
      if (!validDraft(goal, d)) {
        setInvalid(true);
        return;
      }
      if (goal.measureType === "HABIT_PROCESS") {
        const target = prior?.nextCount;
        if (target) scored.push(d.actualCount! >= target);
        summaries.push(
          `${goal.title}: ${d.actualCount}${target ? ` of ${target}` : " (not scored)"} ${d.results}`.trim(),
        );
        plans.push(`${goal.title}: ${d.nextCount} times`);
      } else {
        if (d.execution !== "NA") scored.push(d.execution === "YES");
        summaries.push(
          `${goal.title}: ${d.execution === "NA" ? "Not scored" : d.execution} · ${d.quarterStatus?.replace("_", " ")}${goal.targetValue != null ? ` · ${d.progress}/${goal.targetValue}` : ""} — ${d.results}`,
        );
        plans.push(`${goal.title}: ${d.commitment}`);
      }
    }
    setInvalid(false);
    createCheckIn.mutate(
      {
        ...(structured ? { goalUpdates: cards.map((c) => c.draft) } : {}),
        completedGoal: structured
          ? scored.length > 0 && scored.every(Boolean)
          : values.completedGoal === "yes",
        results: structured
          ? summaries.join("\n").slice(0, 5000)
          : values.results,
        commitments: structured
          ? plans.join("\n").slice(0, 5000)
          : values.commitments,
        rating: values.rating,
        wins: values.wins,
        frictions: values.frictions,
      },
      { onSuccess: () => setSubmitted(true) },
    );
  }

  if (submitted) {
    return (
      <Stack align="center" gap="sm" py="xl">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          style={{
            width: 52,
            height: 52,
            color: "#a85f22",
            padding: 12,
            borderRadius: "50%",
            background: "rgba(230, 165, 50, 0.15)",
            boxSizing: "border-box",
          }}
        >
          <path
            d="M20 6 9 17l-5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <Title order={2}>Check-in submitted</Title>
        <Text c="dimmed">
          Thanks for logging your week, Cheetah Squad. Keep the momentum.
        </Text>
        <Button color="arka" mt="sm" onClick={() => navigate({ to: "/" })}>
          View check-ins
        </Button>
      </Stack>
    );
  }

  return (
    <>
      <Title order={1} mb={4} fz={34}>
        Weekly Check-in
      </Title>
      <Text c="dimmed" mb="xl">
        A few minutes of reflection to keep the squad on track.
      </Text>
      <Stack gap="xs" mb="lg">
        {goals.isError ? (
          <Alert color="red">
            Couldn’t load your goals. Reload before submitting.
          </Alert>
        ) : goals.isLoading ? (
          <Text>Loading goals…</Text>
        ) : !structured ? (
          <Text c="dimmed">No active quarterly goals.</Text>
        ) : (
          <Text fw={600}>Your current quarter goals</Text>
        )}
        {checkIns.isError ? (
          <Alert color="red">
            Couldn’t load last week’s check-in. Reload before submitting.
          </Alert>
        ) : checkIns.isLoading ? (
          <Text>Loading check-in…</Text>
        ) : !previousWeek ? (
          <Text>No check-in was submitted for last week.</Text>
        ) : !previousGoalUpdates.length ||
          !structured ||
          previousGoalUpdates.some(
            (u) => !cards.some((c) => c.goal.id === u.goalId),
          ) ? (
          <>
            <Text fw={600}>Last week’s commitment</Text>
            <Text style={{ whiteSpace: "pre-wrap" }}>
              {previousWeek.commitments?.trim() || "No commitment recorded."}
            </Text>
          </>
        ) : null}
      </Stack>
      <form onSubmit={form.onSubmit(handleSubmit)} noValidate>
        <Stack gap="lg">
          {createCheckIn.isError && (
            <Alert color="red" variant="light" role="alert">
              {createCheckIn.error instanceof ApiError &&
              createCheckIn.error.message.trim()
                ? createCheckIn.error.message
                : "Couldn’t save your check-in. Please try again."}
            </Alert>
          )}

          {structured ? (
            <>
              {cards.map(({ goal, prior, draft }) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  prior={prior}
                  draft={draft}
                  invalid={invalid && !validDraft(goal, draft)}
                  change={(change) =>
                    setUpdates((old) => ({
                      ...old,
                      [goal.id]: { ...draft, ...change },
                    }))
                  }
                />
              ))}
              <Title order={2} size="h3">
                Weekly reflection
              </Title>
            </>
          ) : (
            <>
              <Radio.Group
                label="Did you complete your weekly goal?"
                withAsterisk
                {...form.getInputProps("completedGoal")}
              >
                <Group mt="xs">
                  <Radio value="yes" label="Yes" color="arka" />
                  <Radio value="no" label="No" color="arka" />
                </Group>
              </Radio.Group>

              <Textarea
                label="Results"
                placeholder="What were the results?"
                autosize
                minRows={3}
                withAsterisk
                {...form.getInputProps("results")}
              />

              <Textarea
                label="What actions are you committing to THIS WEEK?"
                description="Submit starting Saturday. Due Monday at noon Central."
                placeholder="List the actions you're committing to..."
                autosize
                minRows={3}
                withAsterisk
                {...form.getInputProps("commitments")}
              />
            </>
          )}

          <Textarea
            label="What went well last week?"
            description="Wins to celebrate."
            placeholder="Share your wins..."
            autosize
            minRows={3}
            withAsterisk
            {...form.getInputProps("wins")}
          />

          <Textarea
            label="What did NOT go well last week?"
            description="What caused friction, got in your way, or is an area of improvement for next week."
            placeholder="What got in your way..."
            autosize
            minRows={3}
            withAsterisk
            {...form.getInputProps("frictions")}
          />

          <Box>
            <Text fw={500} size="sm" mb={4}>
              Performance Rating (1 = Poor, 5 = Outstanding)
            </Text>
            <Group mt={5} gap={4}>
              {[1, 2, 3, 4, 5].map((star) => (
                <UnstyledButton
                  key={star}
                  aria-label={`Rate ${star}`}
                  onClick={() => form.setFieldValue("rating", star)}
                  style={{ lineHeight: 1 }}
                >
                  {star <= form.values.rating ? (
                    <IconStarFilled
                      size={32}
                      color="var(--mantine-color-arka-4)"
                    />
                  ) : (
                    <IconStar
                      size={32}
                      color="var(--mantine-color-dimmed)"
                      style={{ opacity: 0.4 }}
                    />
                  )}
                </UnstyledButton>
              ))}
            </Group>
            {form.errors.rating && (
              <Text size="xs" c="red" mt={4}>
                {form.errors.rating}
              </Text>
            )}
          </Box>

          <Group justify="flex-end" mt="sm">
            <Button
              type="submit"
              disabled={blocked}
              color="arka"
              loading={createCheckIn.isPending}
            >
              Submit check-in
            </Button>
          </Group>
        </Stack>
      </form>
    </>
  );
}
