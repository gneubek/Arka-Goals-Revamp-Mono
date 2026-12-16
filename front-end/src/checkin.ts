/** Payload sent when submitting a check-in. */
export type CheckInInput = {
  completedGoal: boolean;
  results: string;
  commitments: string;
  wins: string;
  frictions: string;
  rating: number;
  goalUpdates?: GoalUpdateInput[];
};

export type GoalUpdateInput = {
  goalId: string;
  measureType: "HABIT_PROCESS" | "OUTCOME";
  results: string;
  actualCount?: number;
  nextCount?: number;
  execution?: "YES" | "PARTIAL" | "NO" | "NA";
  quarterStatus?: "ON_TRACK" | "AT_RISK" | "BEHIND" | "COMPLETE";
  progress?: number;
  commitment?: string;
};

export type CheckInUser = {
  id?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  colorSlot?: number | null;
};

export type Comment = {
  id: string;
  text: string;
  createdAt: string;
  user: CheckInUser;
};

/** A check-in as returned by the API, including who submitted it. */
export type CheckIn = Omit<CheckInInput, "goalUpdates"> & {
  id: string;
  createdAt: string;
  user: CheckInUser;
  comments?: Comment[];
  dueAt?: string | null;
  reportingWeekStart?: string | null;
  timingStatus?: "ON_TIME" | "LATE" | "UNKNOWN";
  kudosCount?: number;
  viewerHasGivenKudos?: boolean;
  canGiveKudos?: boolean;
  goalUpdates?: Array<
    GoalUpdateInput & {
      title?: string;
      frequencyCount?: number | null;
      frequencyPeriod?: string | null;
      targetValue?: number | null;
      previousCount?: number | null;
      previousCommitment?: string | null;
      completionPercent?: number | null;
    }
  > | null;
};
