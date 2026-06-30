import { describe, it, expect } from "vitest";
import { presetRange } from "./dateRanges";

const today = new Date("2026-06-30T12:00:00Z");

describe("presetRange", () => {
  it("today is a single day", () => {
    expect(presetRange("today", today)).toEqual({ since: "2026-06-30", until: "2026-06-30" });
  });
  it("last7 covers 7 inclusive days", () => {
    expect(presetRange("last7", today)).toEqual({ since: "2026-06-24", until: "2026-06-30" });
  });
  it("last30 covers 30 inclusive days", () => {
    expect(presetRange("last30", today)).toEqual({ since: "2026-06-01", until: "2026-06-30" });
  });
  it("thisMonth runs from the 1st to today", () => {
    expect(presetRange("thisMonth", today)).toEqual({ since: "2026-06-01", until: "2026-06-30" });
  });
});
