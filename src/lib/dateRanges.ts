export interface DateRange {
  since: string;
  until: string;
}

export type PresetKey = "today" | "last7" | "last30" | "thisMonth";

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function presetRange(key: PresetKey, today: Date): DateRange {
  const until = toIso(today);
  switch (key) {
    case "today":
      return { since: until, until };
    case "last7":
      return { since: toIso(addDays(today, -6)), until };
    case "last30":
      return { since: toIso(addDays(today, -29)), until };
    case "thisMonth": {
      const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
      return { since: toIso(first), until };
    }
  }
}
