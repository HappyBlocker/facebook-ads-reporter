import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BreakdownTable from "./BreakdownTable";
import type { MetricRow } from "@/lib/meta/types";

const rows: MetricRow[] = [
  {
    id: "c1", name: "Spring Sale", spend: 100, impressions: 1000, clicks: 50,
    conversions: 10, conversionValue: 300, ctr: 0.05, cpc: 2, roas: 3,
  },
];

describe("BreakdownTable", () => {
  it("renders title, row name and formatted spend", () => {
    render(<BreakdownTable title="Chiến dịch" rows={rows} />);
    expect(screen.getByText("Chiến dịch")).toBeInTheDocument();
    expect(screen.getByText("Spring Sale")).toBeInTheDocument();
    expect(screen.getByText("$100")).toBeInTheDocument();
  });

  it("calls onRowClick with the row when a row is clicked", () => {
    const onRowClick = vi.fn();
    render(<BreakdownTable title="Chiến dịch" rows={rows} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByText("Spring Sale"));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });
});
