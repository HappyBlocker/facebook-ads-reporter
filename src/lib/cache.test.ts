import { describe, it, expect, vi } from "vitest";
import { createTtlCache } from "./cache";

describe("createTtlCache", () => {
  it("computes once and serves cached value within TTL", async () => {
    let clock = 1000;
    const cache = createTtlCache<number>(5000, () => clock);
    const producer = vi.fn().mockResolvedValue(42);

    expect(await cache.getOrSet("k", producer)).toBe(42);
    clock = 3000; // still within 5000ms TTL
    expect(await cache.getOrSet("k", producer)).toBe(42);
    expect(producer).toHaveBeenCalledTimes(1);
  });

  it("recomputes after the TTL expires", async () => {
    let clock = 1000;
    const cache = createTtlCache<number>(5000, () => clock);
    const producer = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await cache.getOrSet("k", producer)).toBe(1);
    clock = 7000; // beyond TTL
    expect(await cache.getOrSet("k", producer)).toBe(2);
    expect(producer).toHaveBeenCalledTimes(2);
  });

  it("keys entries independently", async () => {
    const cache = createTtlCache<string>(5000, () => 0);
    expect(await cache.getOrSet("a", async () => "A")).toBe("A");
    expect(await cache.getOrSet("b", async () => "B")).toBe("B");
  });
});
