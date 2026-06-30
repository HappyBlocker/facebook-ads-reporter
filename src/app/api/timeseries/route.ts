import { getMetaConfig, MetaConfigError, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights, MetaApiError } from "@/lib/meta/client";
import { buildTimeSeries } from "@/lib/meta/normalize";
import { createTtlCache } from "@/lib/cache";
import type { TimeSeriesResponse } from "@/lib/meta/types";

const cache = createTtlCache<TimeSeriesResponse>(5 * 60 * 1000);

export interface LoadTimeSeriesParams {
  since: string;
  until: string;
}

export interface LoadTimeSeriesDeps {
  getMetaConfig: () => MetaConfig;
  fetchInsights: typeof fetchInsights;
}

const defaultDeps: LoadTimeSeriesDeps = { getMetaConfig, fetchInsights };

export async function loadTimeSeries(
  params: LoadTimeSeriesParams,
  deps: LoadTimeSeriesDeps = defaultDeps,
): Promise<TimeSeriesResponse> {
  const config = deps.getMetaConfig();
  const raws = await deps.fetchInsights(
    { level: "account", since: params.since, until: params.until, timeIncrement: 1 },
    config,
  );
  return buildTimeSeries(raws);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const since = url.searchParams.get("since");
  const until = url.searchParams.get("until");
  if (!since || !until) {
    return Response.json({ error: "Thiếu tham số since/until" }, { status: 400 });
  }
  const key = `${since}|${until}`;
  try {
    const data = await cache.getOrSet(key, () => loadTimeSeries({ since, until }));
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
