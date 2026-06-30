import { describe, it, expect, vi } from "vitest";
import { GET } from "./route";
import { loadTimeSeries } from "./loadTimeSeries";

function req(url: string): Request {
  return new Request(`http://localhost${url}`);
}

describe("GET /api/timeseries", () => {
  it("400s when since/until are missing", async () => {
    const res = await GET(req("/api/timeseries"));
    expect(res.status).toBe(400);
  });
});

describe("loadTimeSeries", () => {
  it("requests account level with daily increment and sorts points", async () => {
    const fetchInsights = vi.fn().mockResolvedValue([
      { date_start: "2026-06-02", spend: "20", impressions: "200", clicks: "10" },
      { date_start: "2026-06-01", spend: "10", impressions: "100", clicks: "5" },
    ]);
    const res = await loadTimeSeries(
      { since: "2026-06-01", until: "2026-06-02" },
      {
        getMetaConfig: () => ({ accessToken: "t", adAccountId: "act_1", apiVersion: "v23.0" }),
        fetchInsights,
      },
    );
    expect(fetchInsights).toHaveBeenCalledWith(
      expect.objectContaining({ level: "account", timeIncrement: 1 }),
      expect.anything(),
    );
    expect(res.points.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-02"]);
  });
});
