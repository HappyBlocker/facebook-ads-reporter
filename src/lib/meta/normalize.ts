import { computeCtr, computeCpc, computeRoas } from "./metrics";
import {
  CONVERSION_ACTION_TYPE,
  type InsightLevel,
  type InsightsResponse,
  type MetricRow,
  type RawAction,
  type RawInsight,
  type TimeSeriesPoint,
  type TimeSeriesResponse,
} from "./types";

const ID_KEYS: Record<InsightLevel, keyof RawInsight> = {
  account: "account_id",
  campaign: "campaign_id",
  adset: "adset_id",
  ad: "ad_id",
};

const NAME_KEYS: Record<InsightLevel, keyof RawInsight> = {
  account: "account_name",
  campaign: "campaign_name",
  adset: "adset_name",
  ad: "ad_name",
};

function toNumber(value: string | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function sumPurchases(actions: RawAction[] | undefined): number {
  if (!actions) return 0;
  return actions
    .filter((a) => a.action_type === CONVERSION_ACTION_TYPE)
    .reduce((sum, a) => sum + toNumber(a.value), 0);
}

// The summable metric fields, before derived ratios are computed.
type SummableMetrics = Pick<
  MetricRow,
  "spend" | "impressions" | "clicks" | "conversions" | "conversionValue"
>;

// Metric fields shared by MetricRow (minus id/name) and TimeSeriesPoint (minus date).
type DerivedMetrics = Omit<MetricRow, "id" | "name">;

function withDerived(base: SummableMetrics): DerivedMetrics {
  return {
    ...base,
    ctr: computeCtr(base.clicks, base.impressions),
    cpc: computeCpc(base.spend, base.clicks),
    roas: computeRoas(base.conversionValue, base.spend),
  };
}

function toBaseMetrics(raw: RawInsight): DerivedMetrics {
  return withDerived({
    spend: toNumber(raw.spend),
    impressions: toNumber(raw.impressions),
    clicks: toNumber(raw.clicks),
    conversions: sumPurchases(raw.actions),
    conversionValue: sumPurchases(raw.action_values),
  });
}

export function normalizeRow(raw: RawInsight, level: InsightLevel): MetricRow {
  return {
    id: (raw[ID_KEYS[level]] as string | undefined) ?? "",
    name: (raw[NAME_KEYS[level]] as string | undefined) ?? "",
    ...toBaseMetrics(raw),
  };
}

export function buildInsightsResponse(
  raws: RawInsight[],
  level: InsightLevel,
): InsightsResponse {
  const rows = raws.map((raw) => normalizeRow(raw, level));
  const acc = rows.reduce(
    (t, r) => ({
      spend: t.spend + r.spend,
      impressions: t.impressions + r.impressions,
      clicks: t.clicks + r.clicks,
      conversions: t.conversions + r.conversions,
      conversionValue: t.conversionValue + r.conversionValue,
    }),
    { spend: 0, impressions: 0, clicks: 0, conversions: 0, conversionValue: 0 },
  );
  const totals: MetricRow = { id: "totals", name: "Totals", ...withDerived(acc) };
  return { rows, totals };
}

export function buildTimeSeries(raws: RawInsight[]): TimeSeriesResponse {
  const points: TimeSeriesPoint[] = raws.map((raw) => ({
    date: raw.date_start ?? "",
    ...toBaseMetrics(raw),
  }));
  points.sort((a, b) => a.date.localeCompare(b.date));
  return { points };
}
