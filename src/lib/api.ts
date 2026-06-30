import type {
  InsightLevel,
  InsightsResponse,
  TimeSeriesResponse,
} from "@/lib/meta/types";

export class ApiError extends Error {
  constructor(message: string, public kind?: string) {
    super(message);
    this.name = "ApiError";
  }
}

async function getJson<T>(url: string, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(url);
  const body = await res.json();
  if (!res.ok) {
    throw new ApiError(
      (body as { error?: string }).error ?? "Yêu cầu thất bại",
      (body as { kind?: string }).kind,
    );
  }
  return body as T;
}

export async function getInsights(
  params: { level: InsightLevel; since: string; until: string; parentId?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<InsightsResponse> {
  const q = new URLSearchParams({
    level: params.level,
    since: params.since,
    until: params.until,
  });
  if (params.parentId) q.set("parentId", params.parentId);
  return getJson<InsightsResponse>(`/api/insights?${q.toString()}`, fetchImpl);
}

export async function getTimeSeries(
  range: { since: string; until: string },
  fetchImpl: typeof fetch = fetch,
): Promise<TimeSeriesResponse> {
  const q = new URLSearchParams({ since: range.since, until: range.until });
  return getJson<TimeSeriesResponse>(`/api/timeseries?${q.toString()}`, fetchImpl);
}
