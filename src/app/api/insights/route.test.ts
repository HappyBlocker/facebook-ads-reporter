import { describe, it, expect } from "vitest";
import { GET } from "./route";

function req(url: string): Request {
  return new Request(`http://localhost${url}`);
}

describe("GET /api/insights", () => {
  it("400s when since/until are missing", async () => {
    const res = await GET(req("/api/insights?level=campaign"));
    expect(res.status).toBe(400);
  });

  it("400s on an invalid level", async () => {
    const res = await GET(
      req("/api/insights?level=banana&since=2026-06-01&until=2026-06-07"),
    );
    expect(res.status).toBe(400);
  });

  it("maps MetaConfigError to 500 with kind 'config' when env is missing", async () => {
    const prevToken = process.env.META_ACCESS_TOKEN;
    const prevAccount = process.env.META_AD_ACCOUNT_ID;
    delete process.env.META_ACCESS_TOKEN;
    delete process.env.META_AD_ACCOUNT_ID;
    try {
      const res = await GET(req("/api/insights?level=campaign&since=2026-06-01&until=2026-06-07"));
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.kind).toBe("config");
    } finally {
      if (prevToken !== undefined) process.env.META_ACCESS_TOKEN = prevToken;
      if (prevAccount !== undefined) process.env.META_AD_ACCOUNT_ID = prevAccount;
    }
  });
});
