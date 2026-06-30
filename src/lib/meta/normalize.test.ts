import { describe, it, expect } from "vitest";
import { normalizeRow, buildInsightsResponse, buildTimeSeries } from "./normalize";
import type { RawInsight } from "./types";

const campaignRaw: RawInsight = {
  campaign_id: "c1",
  campaign_name: "Spring Sale",
  spend: "100",
  impressions: "1000",
  clicks: "50",
  actions: [
    { action_type: "purchase", value: "10" },
    { action_type: "link_click", value: "40" },
  ],
  action_values: [{ action_type: "purchase", value: "300" }],
};

describe("normalizeRow", () => {
  it("maps id/name by level and parses numeric strings", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.id).toBe("c1");
    expect(row.name).toBe("Spring Sale");
    expect(row.spend).toBe(100);
    expect(row.impressions).toBe(1000);
    expect(row.clicks).toBe(50);
  });

  it("sums only purchase actions into conversions/value", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.conversions).toBe(10);
    expect(row.conversionValue).toBe(300);
  });

  it("computes derived metrics", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.ctr).toBeCloseTo(0.05);
    expect(row.cpc).toBeCloseTo(2);
    expect(row.roas).toBeCloseTo(3);
  });

  it("defaults missing numeric fields to 0 and uses account fields at account level", () => {
    const row = normalizeRow({ account_id: "act_1", account_name: "My Acct" }, "account");
    expect(row.id).toBe("act_1");
    expect(row.name).toBe("My Acct");
    expect(row.spend).toBe(0);
    expect(row.ctr).toBe(0);
    expect(row.cpc).toBe(0);
    expect(row.roas).toBe(0);
  });
});

describe("buildInsightsResponse", () => {
  it("returns rows plus aggregated totals with recomputed ratios", () => {
    const raws: RawInsight[] = [
      campaignRaw,
      {
        campaign_id: "c2",
        campaign_name: "Winter",
        spend: "100",
        impressions: "1000",
        clicks: "50",
        actions: [{ action_type: "purchase", value: "5" }],
        action_values: [{ action_type: "purchase", value: "100" }],
      },
    ];
    const res = buildInsightsResponse(raws, "campaign");
    expect(res.rows).toHaveLength(2);
    expect(res.totals.id).toBe("totals");
    expect(res.totals.spend).toBe(200);
    expect(res.totals.clicks).toBe(100);
    expect(res.totals.conversionValue).toBe(400);
    expect(res.totals.roas).toBeCloseTo(2);
    expect(res.totals.ctr).toBeCloseTo(0.05);
  });
});

describe("buildTimeSeries", () => {
  it("returns an empty points array for empty input", () => {
    expect(buildTimeSeries([]).points).toEqual([]);
  });

  it("produces one point per row keyed by date_start, sorted ascending", () => {
    const raws: RawInsight[] = [
      { date_start: "2026-06-02", spend: "20", impressions: "200", clicks: "10" },
      { date_start: "2026-06-01", spend: "10", impressions: "100", clicks: "5" },
    ];
    const res = buildTimeSeries(raws);
    expect(res.points.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-02"]);
    expect(res.points[1].spend).toBe(20);
    expect(res.points[0].ctr).toBeCloseTo(0.05);
  });
});
