"use client";

import { useCallback, useEffect, useState } from "react";
import DateRangePicker from "@/components/DateRangePicker";
import KpiCards from "@/components/KpiCards";
import BreakdownTable from "@/components/BreakdownTable";
import TimeSeriesChart from "@/components/TimeSeriesChart";
import { getInsights, getTimeSeries, ApiError } from "@/lib/api";
import { presetRange, type DateRange } from "@/lib/dateRanges";
import type {
  InsightLevel,
  InsightsResponse,
  MetricRow,
  TimeSeriesResponse,
} from "@/lib/meta/types";

interface DrillFrame {
  level: InsightLevel;
  parentId?: string;
  parentName: string;
}

const LEVEL_TITLE: Record<InsightLevel, string> = {
  account: "Tài khoản",
  campaign: "Chiến dịch",
  adset: "Nhóm quảng cáo",
  ad: "Quảng cáo",
};

const NEXT_LEVEL: Partial<Record<InsightLevel, InsightLevel>> = {
  campaign: "adset",
  adset: "ad",
};

export default function DashboardPage() {
  const [range, setRange] = useState<DateRange>(() => presetRange("last30", new Date()));
  const [stack, setStack] = useState<DrillFrame[]>([{ level: "campaign", parentName: "Tất cả chiến dịch" }]);
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [series, setSeries] = useState<TimeSeriesResponse | null>(null);
  const [error, setError] = useState<{ message: string; kind?: string } | null>(null);

  const current = stack[stack.length - 1];

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ins, ts] = await Promise.all([
        getInsights({ level: current.level, since: range.since, until: range.until, parentId: current.parentId }),
        getTimeSeries(range),
      ]);
      setInsights(ins);
      setSeries(ts);
    } catch (e) {
      setError({ message: (e as Error).message, kind: e instanceof ApiError ? e.kind : undefined });
    }
  }, [current.level, current.parentId, range]);

  useEffect(() => {
    load();
  }, [load]);

  const onRowClick = (row: MetricRow) => {
    const next = NEXT_LEVEL[current.level];
    if (!next) return;
    setStack((s) => [...s, { level: next, parentId: row.id, parentName: row.name }]);
  };

  const goBack = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <h1>Báo cáo Meta Ads</h1>
      <DateRangePicker value={range} onChange={setRange} />

      {error?.kind === "config" ? (
        <div style={{ background: "#fffbeb", color: "#92400e", border: "1px solid #fde68a", borderRadius: 8, padding: 16, margin: "16px 0" }}>
          <strong>Chưa cấu hình kết nối Meta Ads.</strong>
          <p style={{ margin: "8px 0 0" }}>
            Hãy tạo file <code>.env.local</code> với <code>META_ACCESS_TOKEN</code> và <code>META_AD_ACCOUNT_ID</code> (xem <code>.env.example</code>), rồi tải lại trang.
          </p>
          <p style={{ margin: "8px 0 0", fontSize: 13, color: "#a16207" }}>{error.message}</p>
        </div>
      ) : error ? (
        <div style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 8, padding: 12, margin: "16px 0" }}>
          Không tải được dữ liệu: {error.message}
        </div>
      ) : null}

      {insights && (
        <section style={{ margin: "24px 0" }}>
          <KpiCards totals={insights.totals} />
        </section>
      )}

      {series && (
        <section style={{ margin: "24px 0" }}>
          <h2 style={{ fontSize: 16 }}>Chi tiêu theo ngày</h2>
          <TimeSeriesChart points={series.points} metric="spend" />
        </section>
      )}

      <section style={{ margin: "24px 0" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
          {stack.length > 1 && (
            <button type="button" onClick={goBack}>← Quay lại</button>
          )}
          <span style={{ color: "#6b7280" }}>
            {stack.map((f) => f.parentName).join(" › ")}
          </span>
        </div>
        {insights && (
          <BreakdownTable
            title={LEVEL_TITLE[current.level]}
            rows={insights.rows}
            onRowClick={NEXT_LEVEL[current.level] ? onRowClick : undefined}
          />
        )}
      </section>
    </main>
  );
}
