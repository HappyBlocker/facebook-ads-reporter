import { describe, it, expect, vi } from "vitest";
import { buildInsightsUrl, fetchInsights, MetaApiError } from "./client";
import type { MetaConfig } from "./config";

const config: MetaConfig = {
  accessToken: "tok",
  adAccountId: "act_1",
  apiVersion: "v23.0",
};

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe("buildInsightsUrl", () => {
  it("targets the account insights edge with core params", () => {
    const url = buildInsightsUrl(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      config,
    );
    expect(url).toContain("/v23.0/act_1/insights");
    expect(url).toContain("access_token=tok");
    expect(url).toContain("level=campaign");
    expect(decodeURIComponent(url)).toContain('"since":"2026-06-01"');
    expect(decodeURIComponent(url)).toContain('"until":"2026-06-07"');
  });

  it("adds time_increment when provided", () => {
    const url = buildInsightsUrl(
      { level: "account", since: "2026-06-01", until: "2026-06-07", timeIncrement: 1 },
      config,
    );
    expect(url).toContain("time_increment=1");
  });

  it("filters by campaign.id for adset level with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "adset", since: "2026-06-01", until: "2026-06-07", parentId: "c1" },
      config,
    );
    expect(decodeURIComponent(url)).toContain('"field":"campaign.id"');
    expect(decodeURIComponent(url)).toContain('"value":["c1"]');
  });

  it("filters by adset.id for ad level with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "ad", since: "2026-06-01", until: "2026-06-07", parentId: "a1" },
      config,
    );
    expect(decodeURIComponent(url)).toContain('"field":"adset.id"');
  });

  it("does not add filtering for account level even with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "account", since: "2026-06-01", until: "2026-06-07", parentId: "p1" },
      config,
    );
    expect(decodeURIComponent(url)).not.toContain("filtering");
  });

  it("does not add filtering for campaign level even with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07", parentId: "p1" },
      config,
    );
    expect(decodeURIComponent(url)).not.toContain("filtering");
  });
});

describe("fetchInsights", () => {
  it("returns the data array on success", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ data: [{ campaign_id: "c1", spend: "10" }] }),
    );
    const rows = await fetchInsights(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      config,
      fetchImpl as unknown as typeof fetch,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].campaign_id).toBe("c1");
  });

  it("throws MetaApiError when the body carries an error", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ error: { message: "Invalid token", code: 190 } }, false, 400),
    );
    await expect(
      fetchInsights(
        { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
        config,
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toBeInstanceOf(MetaApiError);
  });

  it("throws MetaApiError when fetchImpl rejects (network error)", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("network down"));
    await expect(
      fetchInsights(
        { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
        config,
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toBeInstanceOf(MetaApiError);
  });
});
