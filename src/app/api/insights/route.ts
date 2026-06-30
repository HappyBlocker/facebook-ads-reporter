import { getMetaConfig, MetaConfigError, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights, MetaApiError } from "@/lib/meta/client";
import { buildInsightsResponse } from "@/lib/meta/normalize";
import { createTtlCache } from "@/lib/cache";
import type { InsightLevel, InsightsResponse } from "@/lib/meta/types";

const LEVELS: InsightLevel[] = ["account", "campaign", "adset", "ad"];
const cache = createTtlCache<InsightsResponse>(5 * 60 * 1000);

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

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const levelParam = url.searchParams.get("level") ?? "campaign";
  const since = url.searchParams.get("since");
  const until = url.searchParams.get("until");
  const parentId = url.searchParams.get("parentId") ?? undefined;

  if (!LEVELS.includes(levelParam as InsightLevel)) {
    return Response.json({ error: `level không hợp lệ: ${levelParam}` }, { status: 400 });
  }
  if (!since || !until) {
    return Response.json({ error: "Thiếu tham số since/until" }, { status: 400 });
  }

  const level = levelParam as InsightLevel;
  const key = `${level}|${since}|${until}|${parentId ?? ""}`;
  try {
    const data = await cache.getOrSet(key, () =>
      loadInsights({ level, since, until, parentId }),
    );
    return Response.json(data);
  } catch (e) {
    if (e instanceof MetaConfigError) {
      return Response.json({ error: e.message, kind: "config" }, { status: 500 });
    }
    if (e instanceof MetaApiError) {
      return Response.json({ error: e.message, kind: "meta", code: e.code }, { status: 502 });
    }
    return Response.json({ error: (e as Error).message, kind: "unknown" }, { status: 500 });
  }
}
