import { describe, it, expect } from "vitest";
import { formatCurrency, formatNumber, formatPercent, formatDecimal } from "./format";

describe("format", () => {
  it("formats currency with no decimals", () => {
    expect(formatCurrency(1234.56)).toBe("$1,235");
  });
  it("formats integers with thousands separators", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
  });
  it("formats a 0..1 ratio as a percent string", () => {
    expect(formatPercent(0.0123)).toBe("1.23%");
  });
  it("formats decimals to a fixed precision", () => {
    expect(formatDecimal(2.5)).toBe("2.50");
    expect(formatDecimal(2.5, 1)).toBe("2.5");
  });
});
