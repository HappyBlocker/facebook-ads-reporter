"use client";

import type { MetricRow } from "@/lib/meta/types";
import { formatCurrency, formatNumber, formatPercent, formatDecimal } from "@/lib/format";

export interface BreakdownTableProps {
  rows: MetricRow[];
  title: string;
  onRowClick?: (row: MetricRow) => void;
}

export default function BreakdownTable({ rows, title, onRowClick }: BreakdownTableProps) {
  const clickable = Boolean(onRowClick);
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
      <caption style={{ textAlign: "left", fontWeight: 600, marginBottom: 8 }}>{title}</caption>
      <thead>
        <tr>
          {["Tên", "Chi tiêu", "Hiển thị", "Click", "CTR", "CPC", "Chuyển đổi", "ROAS"].map((h) => (
            <th key={h} style={{ textAlign: "left", borderBottom: "1px solid #e5e7eb", padding: "6px 8px" }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr
            key={r.id}
            onClick={onRowClick ? () => onRowClick(r) : undefined}
            style={{ cursor: clickable ? "pointer" : "default" }}
          >
            <td style={{ padding: "6px 8px" }}>{r.name}</td>
            <td style={{ padding: "6px 8px" }}>{formatCurrency(r.spend)}</td>
            <td style={{ padding: "6px 8px" }}>{formatNumber(r.impressions)}</td>
            <td style={{ padding: "6px 8px" }}>{formatNumber(r.clicks)}</td>
            <td style={{ padding: "6px 8px" }}>{formatPercent(r.ctr)}</td>
            <td style={{ padding: "6px 8px" }}>{formatCurrency(r.cpc)}</td>
            <td style={{ padding: "6px 8px" }}>{formatNumber(r.conversions)}</td>
            <td style={{ padding: "6px 8px" }}>{formatDecimal(r.roas)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
