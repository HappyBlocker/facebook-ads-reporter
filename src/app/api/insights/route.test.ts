import { describe, it, expect, vi } from "vitest";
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
});
