import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import "@testing-library/jest-dom/vitest";
import WeeklyCheckIn from "./WeeklyCheckIn";
import { useCreateCheckIn, useCheckIns } from "./lib/checkins";
import { useGoals } from "./lib/goals";
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("./lib/checkins", () => ({
  useCreateCheckIn: vi.fn(),
  useCheckIns: vi.fn(),
}));
vi.mock("./lib/goals", () => ({ useGoals: vi.fn() }));
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
});
Object.defineProperty(document, "fonts", {
  configurable: true,
  value: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("weekly check-in context", () => {
  it("renders per-goal cards and matches prior updates by goal id", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T18:00:00Z"));
    const mutate = vi.fn();
    vi.mocked(useCreateCheckIn).mockReturnValue({
      isPending: false,
      mutate,
    } as never);
    vi.mocked(useGoals).mockReturnValue({
      data: [
        {
          id: "habit",
          title: "Run",
          status: "ACTIVE",
          type: "QUARTERLY",
          measureType: "HABIT_PROCESS",
          frequencyCount: 3,
          frequencyPeriod: "WEEK",
          dueDate: null,
        },
        {
          id: "outcome",
          title: "Launch",
          status: "ACTIVE",
          type: "QUARTERLY",
          measureType: "OUTCOME",
          targetValue: 10,
          currentValue: 4,
          dueDate: null,
        },
      ],
      isLoading: false,
    } as never);
    vi.mocked(useCheckIns).mockReturnValue({
      data: [
        {
          reportingWeekStart: "2026-12-05",
          goalUpdates: [
            {
              goalId: "habit",
              actualCount: 2,
              nextCount: 4,
              results: "Good week",
            },
            {
              goalId: "outcome",
              commitment: "Draft launch plan",
              execution: "PARTIAL",
              quarterStatus: "ON_TRACK",
              progress: 4,
              results: "Drafted",
            },
          ],
        },
      ],
      isLoading: false,
    } as never);
    render(
      <MantineProvider env="test">
        <WeeklyCheckIn />
      </MantineProvider>,
    );
    expect(screen.getByText("Run")).toBeInTheDocument();
    expect(screen.getByText("Launch")).toBeInTheDocument();
    expect(screen.getByText("Good week")).toBeInTheDocument();
    expect(screen.getByText("Draft launch plan")).toBeInTheDocument();
    expect(screen.getByLabelText(/actual this week/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/next week count/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quarter status/i)).toBeInTheDocument();
    const enter = (element: HTMLElement, value: string) =>
      fireEvent.change(element, { target: { value } });
    enter(screen.getByLabelText(/actual this week/i), "3");
    expect(screen.getByText(/75%/)).toBeInTheDocument();
    enter(screen.getByLabelText(/next week count/i), "0");
    enter(screen.getByLabelText(/execution/i), "PARTIAL");
    enter(screen.getByLabelText(/quarter status/i), "ON_TRACK");
    enter(screen.getByLabelText(/cumulative progress/i), "6");
    enter(screen.getByLabelText(/next commitment/i), "Publish");
    enter(screen.getByLabelText(/outcome results/i), "Draft complete");
    enter(screen.getByPlaceholderText(/share your wins/i), "Win");
    enter(screen.getByPlaceholderText(/what got in your way/i), "Delay");
    fireEvent.click(screen.getByLabelText("Rate 4"));
    fireEvent.click(screen.getByText("Submit check-in"));
    expect(mutate.mock.calls[0]?.[0]).toMatchObject({
      completedGoal: false,
      rating: 4,
      goalUpdates: [
        { goalId: "habit", actualCount: 3, nextCount: 0 },
        {
          goalId: "outcome",
          execution: "PARTIAL",
          progress: 6,
          quarterStatus: "ON_TRACK",
          commitment: "Publish",
        },
      ],
    });
  });
  it("shows active quarter goals and previous reporting week's commitment", () => {
    vi.mocked(useCreateCheckIn).mockReturnValue({
      isError: false,
      isPending: false,
      mutate: vi.fn(),
    } as never);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T18:00:00Z"));
    vi.mocked(useGoals).mockReturnValue({
      data: [
        {
          id: "g",
          title: "Ship launch",
          status: "ACTIVE",
          type: "QUARTERLY",
          periodChoice: null,
        },
      ],
      isLoading: false,
    } as never);
    vi.mocked(useCheckIns).mockReturnValue({
      data: [
        {
          id: "c",
          reportingWeekStart: "2026-12-05",
          commitments: "Finish prototype",
        },
      ],
      isLoading: false,
    } as never);
    render(
      <MantineProvider env="test">
        <WeeklyCheckIn />
      </MantineProvider>,
    );
    expect(screen.getByText("Ship launch")).toBeInTheDocument();
    expect(screen.getByText("Finish prototype")).toBeInTheDocument();
    expect(useGoals).toHaveBeenCalledWith(true);
    expect(useCheckIns).toHaveBeenCalledWith(true);
  });

  it("distinguishes a skipped week from unavailable data across New Year", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-02T06:01:00Z"));
    vi.mocked(useCreateCheckIn).mockReturnValue({} as never);
    vi.mocked(useGoals).mockReturnValue({ data: [] } as never);
    vi.mocked(useCheckIns).mockReturnValue({
      data: [{ reportingWeekStart: "2026-12-19", commitments: "Older" }],
    } as never);
    const form = () => (
      <MantineProvider env="test">
        <WeeklyCheckIn />
      </MantineProvider>
    );
    const view = render(form());
    expect(screen.getByText(/No check-in was submitted/)).toBeInTheDocument();
    vi.mocked(useCheckIns).mockReturnValue({ isError: true } as never);
    view.rerender(form());
    expect(screen.getByText(/Couldn’t load last week/)).toBeInTheDocument();
    expect(
      screen.getByText("Submit check-in").closest("button"),
    ).toBeDisabled();
    vi.mocked(useCheckIns).mockReturnValue({
      data: [{ reportingWeekStart: "2026-12-26", commitments: "Prior year" }],
    } as never);
    view.rerender(form());
    expect(screen.getByText("Prior year")).toBeInTheDocument();
  });
});
