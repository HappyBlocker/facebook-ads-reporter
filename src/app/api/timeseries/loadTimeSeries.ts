import { getMetaConfig, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights } from "@/lib/meta/client";
import { buildTimeSeries } from "@/lib/meta/normalize";
import type { TimeSeriesResponse } from "@/lib/meta/types";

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
