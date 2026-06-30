import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import KpiCards from "./KpiCards";
import type { MetricRow } from "@/lib/meta/types";

const totals: MetricRow = {
  id: "totals",
  name: "Totals",
  spend: 1234,
  impressions: 100000,
  clicks: 2000,
  conversions: 50,
  conversionValue: 6000,
  ctr: 0.02,
  cpc: 0.617,
  roas: 4.86,
};

describe("KpiCards", () => {
  it("renders labels and formatted values", () => {
    render(<KpiCards totals={totals} />);
    expect(screen.getByText("Chi tiêu")).toBeInTheDocument();
    expect(screen.getByText("$1,234")).toBeInTheDocument();
    expect(screen.getByText("CTR")).toBeInTheDocument();
    expect(screen.getByText("2.00%")).toBeInTheDocument();
    expect(screen.getByText("ROAS")).toBeInTheDocument();
    expect(screen.getByText("4.86")).toBeInTheDocument();
  });
});
