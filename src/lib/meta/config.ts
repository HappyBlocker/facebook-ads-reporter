export interface MetaConfig {
  accessToken: string;
  adAccountId: string;
  apiVersion: string;
}

export class MetaConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaConfigError";
  }
}

const DEFAULT_API_VERSION = "v23.0";

export function getMetaConfig(
  env: Record<string, string | undefined> = process.env,
): MetaConfig {
  const missing: string[] = [];
  const accessToken = env.META_ACCESS_TOKEN;
  const adAccountId = env.META_AD_ACCOUNT_ID;
  if (!accessToken) missing.push("META_ACCESS_TOKEN");
  if (!adAccountId) missing.push("META_AD_ACCOUNT_ID");
  if (missing.length > 0) {
    throw new MetaConfigError(
      `Thiếu biến môi trường: ${missing.join(", ")}. Xem .env.example.`,
    );
  }
  return {
    accessToken: accessToken as string,
    adAccountId: adAccountId as string,
    apiVersion: env.META_API_VERSION || DEFAULT_API_VERSION,
  };
}
