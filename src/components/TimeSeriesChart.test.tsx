import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TimeSeriesChart from "./TimeSeriesChart";
import type { TimeSeriesPoint } from "@/lib/meta/types";

const points: TimeSeriesPoint[] = [
  { date: "2026-06-01", spend: 10, impressions: 100, clicks: 5, conversions: 1, conversionValue: 30, ctr: 0.05, cpc: 2, roas: 3 },
];

describe("TimeSeriesChart", () => {
  it("renders without crashing when given points", () => {
    const { container } = render(<TimeSeriesChart points={points} />);
    expect(container).toBeTruthy();
  });

  it("shows an empty-state message when there are no points", () => {
    render(<TimeSeriesChart points={[]} />);
    expect(screen.getByText("Không có dữ liệu")).toBeInTheDocument();
  });
});
