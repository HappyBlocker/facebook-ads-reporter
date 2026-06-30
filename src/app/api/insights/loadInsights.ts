import { getMetaConfig, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights } from "@/lib/meta/client";
import { buildInsightsResponse } from "@/lib/meta/normalize";
import type { InsightLevel, InsightsResponse } from "@/lib/meta/types";

export interface LoadInsightsParams {
  level: InsightLevel;
  since: string;
  until: string;
  parentId?: string;
}

export interface LoadInsightsDeps {
  getMetaConfig: () => MetaConfig;
  fetchInsights: typeof fetchInsights;
}

const defaultDeps: LoadInsightsDeps = { getMetaConfig, fetchInsights };

export async function loadInsights(
  params: LoadInsightsParams,
  deps: LoadInsightsDeps = defaultDeps,
): Promise<InsightsResponse> {
  const config = deps.getMetaConfig();
  const raws = await deps.fetchInsights(
    { level: params.level, since: params.since, until: params.until, parentId: params.parentId },
    config,
  );
  return buildInsightsResponse(raws, params.level);
}
