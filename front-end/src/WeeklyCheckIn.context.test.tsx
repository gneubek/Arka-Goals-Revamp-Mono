import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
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
  value: vi
    .fn()
    .mockImplementation(() => ({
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
    vi.mocked(useCheckIns).mockReturnValue({
      data: [{ reportingWeekStart: "2026-12-26", commitments: "Prior year" }],
    } as never);
    view.rerender(form());
    expect(screen.getByText("Prior year")).toBeInTheDocument();
  });
});
