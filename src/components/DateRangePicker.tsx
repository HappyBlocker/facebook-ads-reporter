"use client";

import { presetRange, type DateRange, type PresetKey } from "@/lib/dateRanges";

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "last7", label: "7 ngày" },
  { key: "last30", label: "30 ngày" },
  { key: "thisMonth", label: "Tháng này" },
];

export interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export default function DateRangePicker({ value, onChange }: DateRangePickerProps) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      {PRESETS.map((p) => (
        <button key={p.key} type="button" onClick={() => onChange(presetRange(p.key, new Date()))}>
          {p.label}
        </button>
      ))}
      <label>
        Từ ngày
        <input
          type="date"
          value={value.since}
          onChange={(e) => onChange({ ...value, since: e.target.value })}
        />
      </label>
      <label>
        Đến ngày
        <input
          type="date"
          value={value.until}
          onChange={(e) => onChange({ ...value, until: e.target.value })}
        />
      </label>
    </div>
  );
}
