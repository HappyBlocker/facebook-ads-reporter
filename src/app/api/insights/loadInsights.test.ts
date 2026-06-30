import { describe, it, expect, vi } from "vitest";
import { loadInsights } from "./loadInsights";

const deps = {
  getMetaConfig: () => ({ accessToken: "t", adAccountId: "act_1", apiVersion: "v23.0" }),
  fetchInsights: vi.fn().mockResolvedValue([
    { campaign_id: "c1", campaign_name: "A", spend: "100", impressions: "1000", clicks: "50" },
  ]),
};

describe("loadInsights", () => {
  it("returns a normalized response with totals", async () => {
    const res = await loadInsights(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      deps,
    );
    expect(res.rows).toHaveLength(1);
    expect(res.totals.spend).toBe(100);
  });
});
