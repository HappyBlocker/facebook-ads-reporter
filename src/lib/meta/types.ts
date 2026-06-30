export type InsightLevel = "account" | "campaign" | "adset" | "ad";

export const CONVERSION_ACTION_TYPE = "purchase";

export interface RawAction {
  action_type: string;
  value: string;
}

export interface RawInsight {
  account_id?: string;
  account_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  ad_id?: string;
  ad_name?: string;
  date_start?: string;
  date_stop?: string;
  spend?: string;
  impressions?: string;
  clicks?: string;
  actions?: RawAction[];
  action_values?: RawAction[];
}

export interface MetricRow {
  id: string;
  name: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  roas: number;
}

export interface InsightsResponse {
  rows: MetricRow[];
  totals: MetricRow;
}

export interface TimeSeriesPoint {
  date: string;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  roas: number;
}

export interface TimeSeriesResponse {
  points: TimeSeriesPoint[];
}
