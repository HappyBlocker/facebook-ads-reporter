import { describe, it, expect } from "vitest";
import { computeCtr, computeCpc, computeRoas } from "./metrics";

describe("metrics", () => {
  it("computes CTR as clicks/impressions", () => {
    expect(computeCtr(50, 1000)).toBeCloseTo(0.05);
  });
  it("returns 0 CTR when impressions are 0", () => {
    expect(computeCtr(5, 0)).toBe(0);
  });
  it("computes CPC as spend/clicks", () => {
    expect(computeCpc(100, 40)).toBeCloseTo(2.5);
  });
  it("returns 0 CPC when clicks are 0", () => {
    expect(computeCpc(100, 0)).toBe(0);
  });
  it("computes ROAS as conversionValue/spend", () => {
    expect(computeRoas(300, 100)).toBeCloseTo(3);
  });
  it("returns 0 ROAS when spend is 0", () => {
    expect(computeRoas(300, 0)).toBe(0);
  });
});
