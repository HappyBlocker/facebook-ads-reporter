import { describe, it, expect } from "vitest";
import { getMetaConfig, MetaConfigError } from "./config";

describe("getMetaConfig", () => {
  it("reads token and account id and defaults the version", () => {
    const cfg = getMetaConfig({
      META_ACCESS_TOKEN: "tok",
      META_AD_ACCOUNT_ID: "act_1",
    });
    expect(cfg.accessToken).toBe("tok");
    expect(cfg.adAccountId).toBe("act_1");
    expect(cfg.apiVersion).toBe("v23.0");
  });

  it("uses an explicit api version when present", () => {
    const cfg = getMetaConfig({
      META_ACCESS_TOKEN: "tok",
      META_AD_ACCOUNT_ID: "act_1",
      META_API_VERSION: "v21.0",
    });
    expect(cfg.apiVersion).toBe("v21.0");
  });

  it("throws MetaConfigError naming all missing vars", () => {
    try {
      getMetaConfig({});
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(MetaConfigError);
      expect((e as Error).message).toContain("META_ACCESS_TOKEN");
      expect((e as Error).message).toContain("META_AD_ACCOUNT_ID");
    }
  });
});
