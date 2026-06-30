import type { MetricRow } from "@/lib/meta/types";
import { formatCurrency, formatNumber, formatPercent, formatDecimal } from "@/lib/format";

export interface KpiCardsProps {
  totals: MetricRow;
}

export default function KpiCards({ totals }: KpiCardsProps) {
  const cards: { label: string; value: string }[] = [
    { label: "Chi tiêu", value: formatCurrency(totals.spend) },
    { label: "Hiển thị", value: formatNumber(totals.impressions) },
    { label: "Lượt click", value: formatNumber(totals.clicks) },
    { label: "CTR", value: formatPercent(totals.ctr) },
    { label: "CPC", value: formatCurrency(totals.cpc) },
    { label: "Chuyển đổi", value: formatNumber(totals.conversions) },
    { label: "ROAS", value: formatDecimal(totals.roas) },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
      {cards.map((c) => (
        <div key={c.label} style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: 12 }}>
          <div style={{ fontSize: 12, color: "#6b7280" }}>{c.label}</div>
          <div style={{ fontSize: 22, fontWeight: 600 }}>{c.value}</div>
        </div>
      ))}
    </div>
  );
}
