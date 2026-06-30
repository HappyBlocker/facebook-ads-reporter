import type { MetaConfig } from "./config";
import type { InsightLevel, RawInsight } from "./types";

const FIELDS_BY_LEVEL: Record<InsightLevel, string[]> = {
  account: ["account_id", "account_name"],
  campaign: ["campaign_id", "campaign_name"],
  adset: ["adset_id", "adset_name"],
  ad: ["ad_id", "ad_name"],
};

const BASE_FIELDS = ["spend", "impressions", "clicks", "actions", "action_values"];

const PARENT_FILTER_FIELD: Partial<Record<InsightLevel, string>> = {
  adset: "campaign.id",
  ad: "adset.id",
};

export interface FetchInsightsParams {
  level: InsightLevel;
  since: string;
  until: string;
  parentId?: string;
  timeIncrement?: number;
}

export class MetaApiError extends Error {
  constructor(
    message: string,
    public code?: number,
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

export function buildInsightsUrl(
  params: FetchInsightsParams,
  config: MetaConfig,
): string {
  const base = `https://graph.facebook.com/${config.apiVersion}/${config.adAccountId}/insights`;
  const fields = [...FIELDS_BY_LEVEL[params.level], ...BASE_FIELDS];
  const query = new URLSearchParams({
    access_token: config.accessToken,
    level: params.level,
    fields: fields.join(","),
    time_range: JSON.stringify({ since: params.since, until: params.until }),
    limit: "500",
  });
  if (params.timeIncrement !== undefined) {
    query.set("time_increment", String(params.timeIncrement));
  }
  const filterField = params.parentId !== undefined ? PARENT_FILTER_FIELD[params.level] : undefined;
  if (filterField) {
    query.set(
      "filtering",
      JSON.stringify([
        { field: filterField, operator: "IN", value: [params.parentId] },
      ]),
    );
  }
  return `${base}?${query.toString()}`;
}

export async function fetchInsights(
  params: FetchInsightsParams,
  config: MetaConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<RawInsight[]> {
  const url = buildInsightsUrl(params, config);
  let body: { data?: RawInsight[]; error?: { message: string; code?: number } };
  let response: Response;
  try {
    response = await fetchImpl(url);
    body = await response.json();
  } catch (e) {
    throw new MetaApiError(
      `Không gọi được Meta API: ${(e as Error).message}`,
    );
  }
  if (!response.ok || body.error) {
    throw new MetaApiError(
      body.error?.message ?? `Meta API trả lỗi (HTTP ${response.status})`,
      body.error?.code,
    );
  }
  return body.data ?? [];
}
