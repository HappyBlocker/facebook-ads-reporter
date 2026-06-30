"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { TimeSeriesPoint } from "@/lib/meta/types";

export interface TimeSeriesChartProps {
  points: TimeSeriesPoint[];
  metric?: "spend" | "clicks" | "impressions";
}

export default function TimeSeriesChart({ points, metric = "spend" }: TimeSeriesChartProps) {
  if (points.length === 0) {
    return <div style={{ color: "#6b7280", padding: 24 }}>Không có dữ liệu</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={points}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="date" />
        <YAxis />
        <Tooltip />
        <Line type="monotone" dataKey={metric} stroke="#2563eb" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
