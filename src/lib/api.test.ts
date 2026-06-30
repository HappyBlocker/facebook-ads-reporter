import { describe, it, expect, vi } from "vitest";
import { getInsights, getTimeSeries } from "./api";

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe("getInsights", () => {
  it("builds the query and returns parsed JSON", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ rows: [], totals: { id: "totals" } }),
    );
    await getInsights(
      { level: "adset", since: "2026-06-01", until: "2026-06-07", parentId: "c1" },
      fetchImpl as unknown as typeof fetch,
    );
    const calledUrl = (fetchImpl.mock.calls[0][0] as string);
    expect(calledUrl).toContain("/api/insights?");
    expect(calledUrl).toContain("level=adset");
    expect(calledUrl).toContain("parentId=c1");
    expect(calledUrl).toContain("since=2026-06-01");
    expect(calledUrl).toContain("until=2026-06-07");
  });

  it("throws with the server error message on failure", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error: "boom" }, false));
    await expect(
      getInsights(
        { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toThrow("boom");
  });

  it("throws an ApiError carrying the server kind discriminator", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      { ok: false, json: async () => ({ error: "boom", kind: "config" }) } as unknown as Response,
    );
    await expect(
      getInsights({ level: "campaign", since: "2026-06-01", until: "2026-06-07" }, fetchImpl as unknown as typeof fetch),
    ).rejects.toMatchObject({ kind: "config" });
  });
});

describe("getTimeSeries", () => {
  it("requests /api/timeseries with the range", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ points: [] }));
    await getTimeSeries(
      { since: "2026-06-01", until: "2026-06-07" },
      fetchImpl as unknown as typeof fetch,
    );
    const calledUrl = (fetchImpl.mock.calls[0][0] as string);
    expect(calledUrl).toContain("/api/timeseries?");
    expect(calledUrl).toContain("since=2026-06-01");
  });
});
