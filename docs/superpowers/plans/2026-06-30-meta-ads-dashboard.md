# Meta Ads Reporting Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a read-only web dashboard that pulls Meta Ads (Facebook/Instagram) performance data directly from the Meta Marketing API and displays account/campaign/adset/ad metrics plus daily time-series charts.

**Architecture:** A single Next.js (App Router) app. Server-only Route Handlers under `app/api/` read a fixed access token from environment variables, call the Meta Graph API, normalize and cache the results, and return JSON. React components fetch only these internal endpoints — the token never reaches the browser.

**Tech Stack:** Next.js 15 (App Router) + TypeScript, React 19, Recharts (charts), Vitest + @testing-library/react + jsdom (tests).

## Global Constraints

- **Read-only:** no campaign management, no DB, no scheduled reports, no multi-user/OAuth.
- **Token is server-only:** `META_ACCESS_TOKEN` must never be imported into a Client Component or sent to the browser. Only files under `src/lib/meta/` and `src/app/api/` may read it.
- **Derived metrics computed locally:** CTR = clicks/impressions, CPC = spend/clicks, ROAS = conversionValue/spend. Never trust Meta's pre-computed ratio fields. Every divisor guarded against zero (return `0`).
- **Single ad account:** account id comes from `META_AD_ACCOUNT_ID` (format `act_XXXXXXXX`). No account picker.
- **Language:** code identifiers and comments in English; user-facing UI copy in Vietnamese.
- **Graph API version:** default `v23.0`, overridable via `META_API_VERSION`.
- **Conversion definition:** conversions and conversionValue are summed from `actions`/`action_values` entries whose `action_type === "purchase"`. Defined once as a constant.

## File Structure

```
package.json, tsconfig.json, next.config.mjs, vitest.config.ts, .env.example
src/lib/format.ts                  # number/currency/percent formatting (pure)
src/lib/cache.ts                   # generic TTL cache with injectable clock
src/lib/meta/types.ts              # shared TS types (raw + normalized)
src/lib/meta/metrics.ts            # computeCtr/computeCpc/computeRoas (pure)
src/lib/meta/normalize.ts          # raw Graph rows -> MetricRow / TimeSeriesPoint
src/lib/meta/config.ts             # read+validate env -> MetaConfig
src/lib/meta/client.ts             # fetchInsights() against Graph API
src/app/api/insights/route.ts      # GET /api/insights
src/app/api/timeseries/route.ts    # GET /api/timeseries
src/components/DateRangePicker.tsx # time-range control
src/components/KpiCards.tsx        # overview KPI cards
src/components/BreakdownTable.tsx  # reusable drill-down table
src/components/TimeSeriesChart.tsx # daily line chart
src/app/layout.tsx                 # root layout
src/app/page.tsx                   # dashboard page (client) + missing-env state
```

Test files live next to sources as `*.test.ts(x)`.

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `.env.example`, `.gitignore`, `src/app/layout.tsx`, `src/lib/smoke.ts`
- Test: `src/lib/smoke.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: a working Next.js + Vitest toolchain. `npm run dev`, `npm run build`, `npm test` all run. `src/lib/smoke.ts` exports `add(a: number, b: number): number` (placeholder, deleted in Task 2's commit if desired — keep simple, leave it).

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "facebook-ads-reporter",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "next": "15.1.0",
    "react": "19.0.0",
    "react-dom": "19.0.0",
    "recharts": "2.15.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "6.6.3",
    "@testing-library/react": "16.1.0",
    "@types/node": "22.10.2",
    "@types/react": "19.0.2",
    "@types/react-dom": "19.0.2",
    "jsdom": "25.0.1",
    "typescript": "5.7.2",
    "vitest": "2.1.8",
    "@vitejs/plugin-react": "4.3.4"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.mjs`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

- [ ] **Step 4: Create `vitest.config.ts` and `vitest.setup.ts`**

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
```

`vitest.setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: Create `.gitignore` and `.env.example`**

`.gitignore`:
```
node_modules
.next
.env
.env.local
*.log
coverage
```

`.env.example`:
```
# Meta Marketing API credentials (server-only — never expose to the browser)
META_ACCESS_TOKEN=your_long_lived_access_token
META_AD_ACCOUNT_ID=act_1234567890
# Optional: Graph API version, defaults to v23.0
META_API_VERSION=v23.0
```

- [ ] **Step 6: Create `src/app/layout.tsx`**

```tsx
import type { ReactNode } from "react";

export const metadata = {
  title: "Meta Ads Dashboard",
  description: "Báo cáo hiệu suất quảng cáo Meta Ads",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 7: Write the failing smoke test**

`src/lib/smoke.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { add } from "./smoke";

describe("smoke", () => {
  it("adds two numbers", () => {
    expect(add(2, 3)).toBe(5);
  });
});
```

- [ ] **Step 8: Run test to verify it fails**

Run: `npm install && npm test`
Expected: FAIL — cannot resolve `./smoke`.

- [ ] **Step 9: Create `src/lib/smoke.ts`**

```ts
export function add(a: number, b: number): number {
  return a + b;
}
```

- [ ] **Step 10: Run test + typecheck**

Run: `npm test && npx tsc --noEmit`
Expected: test PASS, no type errors.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js + Vitest project"
```

---

### Task 2: Formatting helpers

**Files:**
- Create: `src/lib/format.ts`
- Test: `src/lib/format.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `formatCurrency(value: number, currency?: string): string` — default currency `"USD"`, no decimals for whole-dollar readability (e.g. `$1,235`).
  - `formatNumber(value: number): string` — thousands-separated integer.
  - `formatPercent(ratio: number): string` — input is a 0..1 ratio, output like `"1.23%"` (2 decimals).
  - `formatDecimal(value: number, digits?: number): string` — default 2 digits, for CPC/ROAS.

- [ ] **Step 1: Write the failing test**

`src/lib/format.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { formatCurrency, formatNumber, formatPercent, formatDecimal } from "./format";

describe("format", () => {
  it("formats currency with no decimals", () => {
    expect(formatCurrency(1234.56)).toBe("$1,235");
  });
  it("formats integers with thousands separators", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
  });
  it("formats a 0..1 ratio as a percent string", () => {
    expect(formatPercent(0.0123)).toBe("1.23%");
  });
  it("formats decimals to a fixed precision", () => {
    expect(formatDecimal(2.5)).toBe("2.50");
    expect(formatDecimal(2.5, 1)).toBe("2.5");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- format`
Expected: FAIL — cannot resolve `./format`.

- [ ] **Step 3: Implement `src/lib/format.ts`**

```ts
export function formatCurrency(value: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(2)}%`;
}

export function formatDecimal(value: number, digits = 2): string {
  return value.toFixed(digits);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- format`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/format.ts src/lib/format.test.ts
git commit -m "feat: add number/currency/percent formatting helpers"
```

---

### Task 3: Metric calculations

**Files:**
- Create: `src/lib/meta/metrics.ts`
- Test: `src/lib/meta/metrics.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `computeCtr(clicks: number, impressions: number): number` — ratio 0..1, returns `0` when impressions are 0.
  - `computeCpc(spend: number, clicks: number): number` — returns `0` when clicks are 0.
  - `computeRoas(conversionValue: number, spend: number): number` — returns `0` when spend is 0.

- [ ] **Step 1: Write the failing test**

`src/lib/meta/metrics.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { computeCtr, computeCpc, computeRoas } from "./metrics";

describe("metrics", () => {
  it("computes CTR as clicks/impressions", () => {
    expect(computeCtr(50, 1000)).toBeCloseTo(0.05);
  });
  it("returns 0 CTR when impressions are 0", () => {
    expect(computeCtr(5, 0)).toBe(0);
  });
  it("computes CPC as spend/clicks", () => {
    expect(computeCpc(100, 40)).toBeCloseTo(2.5);
  });
  it("returns 0 CPC when clicks are 0", () => {
    expect(computeCpc(100, 0)).toBe(0);
  });
  it("computes ROAS as conversionValue/spend", () => {
    expect(computeRoas(300, 100)).toBeCloseTo(3);
  });
  it("returns 0 ROAS when spend is 0", () => {
    expect(computeRoas(300, 0)).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- metrics`
Expected: FAIL — cannot resolve `./metrics`.

- [ ] **Step 3: Implement `src/lib/meta/metrics.ts`**

```ts
export function computeCtr(clicks: number, impressions: number): number {
  return impressions > 0 ? clicks / impressions : 0;
}

export function computeCpc(spend: number, clicks: number): number {
  return clicks > 0 ? spend / clicks : 0;
}

export function computeRoas(conversionValue: number, spend: number): number {
  return spend > 0 ? conversionValue / spend : 0;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- metrics`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/meta/metrics.ts src/lib/meta/metrics.test.ts
git commit -m "feat: add derived metric calculations (CTR/CPC/ROAS)"
```

---

### Task 4: Types + normalization

**Files:**
- Create: `src/lib/meta/types.ts`, `src/lib/meta/normalize.ts`
- Test: `src/lib/meta/normalize.test.ts`

**Interfaces:**
- Consumes: `computeCtr`, `computeCpc`, `computeRoas` from `./metrics`.
- Produces (in `types.ts`):
  - `type InsightLevel = "account" | "campaign" | "adset" | "ad"`
  - `interface RawInsight` — raw Graph API row (all numeric fields are strings, per Graph API).
  - `interface MetricRow { id: string; name: string; spend: number; impressions: number; clicks: number; conversions: number; conversionValue: number; ctr: number; cpc: number; roas: number }`
  - `interface InsightsResponse { rows: MetricRow[]; totals: MetricRow }`
  - `interface TimeSeriesPoint extends Omit<MetricRow, "id" | "name"> { date: string }`
  - `interface TimeSeriesResponse { points: TimeSeriesPoint[] }`
  - `const CONVERSION_ACTION_TYPE = "purchase"`
- Produces (in `normalize.ts`):
  - `normalizeRow(raw: RawInsight, level: InsightLevel): MetricRow`
  - `buildInsightsResponse(raws: RawInsight[], level: InsightLevel): InsightsResponse`
  - `buildTimeSeries(raws: RawInsight[]): TimeSeriesResponse`

- [ ] **Step 1: Create `src/lib/meta/types.ts`**

```ts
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
```

- [ ] **Step 2: Write the failing test**

`src/lib/meta/normalize.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { normalizeRow, buildInsightsResponse, buildTimeSeries } from "./normalize";
import type { RawInsight } from "./types";

const campaignRaw: RawInsight = {
  campaign_id: "c1",
  campaign_name: "Spring Sale",
  spend: "100",
  impressions: "1000",
  clicks: "50",
  actions: [
    { action_type: "purchase", value: "10" },
    { action_type: "link_click", value: "40" },
  ],
  action_values: [{ action_type: "purchase", value: "300" }],
};

describe("normalizeRow", () => {
  it("maps id/name by level and parses numeric strings", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.id).toBe("c1");
    expect(row.name).toBe("Spring Sale");
    expect(row.spend).toBe(100);
    expect(row.impressions).toBe(1000);
    expect(row.clicks).toBe(50);
  });

  it("sums only purchase actions into conversions/value", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.conversions).toBe(10);
    expect(row.conversionValue).toBe(300);
  });

  it("computes derived metrics", () => {
    const row = normalizeRow(campaignRaw, "campaign");
    expect(row.ctr).toBeCloseTo(0.05);
    expect(row.cpc).toBeCloseTo(2);
    expect(row.roas).toBeCloseTo(3);
  });

  it("defaults missing numeric fields to 0 and uses account fields at account level", () => {
    const row = normalizeRow({ account_id: "act_1", account_name: "My Acct" }, "account");
    expect(row.id).toBe("act_1");
    expect(row.name).toBe("My Acct");
    expect(row.spend).toBe(0);
    expect(row.ctr).toBe(0);
  });
});

describe("buildInsightsResponse", () => {
  it("returns rows plus aggregated totals with recomputed ratios", () => {
    const raws: RawInsight[] = [
      campaignRaw,
      {
        campaign_id: "c2",
        campaign_name: "Winter",
        spend: "100",
        impressions: "1000",
        clicks: "50",
        actions: [{ action_type: "purchase", value: "5" }],
        action_values: [{ action_type: "purchase", value: "100" }],
      },
    ];
    const res = buildInsightsResponse(raws, "campaign");
    expect(res.rows).toHaveLength(2);
    expect(res.totals.id).toBe("totals");
    expect(res.totals.spend).toBe(200);
    expect(res.totals.clicks).toBe(100);
    expect(res.totals.conversionValue).toBe(400);
    expect(res.totals.roas).toBeCloseTo(2);
    expect(res.totals.ctr).toBeCloseTo(0.05);
  });
});

describe("buildTimeSeries", () => {
  it("produces one point per row keyed by date_start, sorted ascending", () => {
    const raws: RawInsight[] = [
      { date_start: "2026-06-02", spend: "20", impressions: "200", clicks: "10" },
      { date_start: "2026-06-01", spend: "10", impressions: "100", clicks: "5" },
    ];
    const res = buildTimeSeries(raws);
    expect(res.points.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-02"]);
    expect(res.points[1].spend).toBe(20);
    expect(res.points[0].ctr).toBeCloseTo(0.05);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- normalize`
Expected: FAIL — cannot resolve `./normalize`.

- [ ] **Step 4: Implement `src/lib/meta/normalize.ts`**

```ts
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

function withDerived(base: Omit<MetricRow, "ctr" | "cpc" | "roas">): MetricRow {
  return {
    ...base,
    ctr: computeCtr(base.clicks, base.impressions),
    cpc: computeCpc(base.spend, base.clicks),
    roas: computeRoas(base.conversionValue, base.spend),
  };
}

export function normalizeRow(raw: RawInsight, level: InsightLevel): MetricRow {
  return withDerived({
    id: (raw[ID_KEYS[level]] as string | undefined) ?? "",
    name: (raw[NAME_KEYS[level]] as string | undefined) ?? "",
    spend: toNumber(raw.spend),
    impressions: toNumber(raw.impressions),
    clicks: toNumber(raw.clicks),
    conversions: sumPurchases(raw.actions),
    conversionValue: sumPurchases(raw.action_values),
  });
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
  const totals = withDerived({ id: "totals", name: "Totals", ...acc });
  return { rows, totals };
}

export function buildTimeSeries(raws: RawInsight[]): TimeSeriesResponse {
  const points: TimeSeriesPoint[] = raws.map((raw) => {
    const row = normalizeRow(raw, "account");
    return {
      date: raw.date_start ?? "",
      spend: row.spend,
      impressions: row.impressions,
      clicks: row.clicks,
      conversions: row.conversions,
      conversionValue: row.conversionValue,
      ctr: row.ctr,
      cpc: row.cpc,
      roas: row.roas,
    };
  });
  points.sort((a, b) => a.date.localeCompare(b.date));
  return { points };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- normalize`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/meta/types.ts src/lib/meta/normalize.ts src/lib/meta/normalize.test.ts
git commit -m "feat: add Meta insight types and normalization"
```

---

### Task 5: Config loader

**Files:**
- Create: `src/lib/meta/config.ts`
- Test: `src/lib/meta/config.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `interface MetaConfig { accessToken: string; adAccountId: string; apiVersion: string }`
  - `class MetaConfigError extends Error`
  - `getMetaConfig(env?: Record<string, string | undefined>): MetaConfig` — defaults `env` to `process.env`; throws `MetaConfigError` listing every missing required var; `apiVersion` defaults to `"v23.0"`.

- [ ] **Step 1: Write the failing test**

`src/lib/meta/config.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { getMetaConfig, MetaConfigError } from "./config";

describe("getMetaConfig", () => {
  it("reads token and account id and defaults the version", () => {
    const cfg = getMetaConfig({
      META_ACCESS_TOKEN: "tok",
      META_AD_ACCOUNT_ID: "act_1",
    });
    expect(cfg.accessToken).toBe("tok");
    expect(cfg.adAccountId).toBe("act_1");
    expect(cfg.apiVersion).toBe("v23.0");
  });

  it("uses an explicit api version when present", () => {
    const cfg = getMetaConfig({
      META_ACCESS_TOKEN: "tok",
      META_AD_ACCOUNT_ID: "act_1",
      META_API_VERSION: "v21.0",
    });
    expect(cfg.apiVersion).toBe("v21.0");
  });

  it("throws MetaConfigError naming all missing vars", () => {
    try {
      getMetaConfig({});
      throw new Error("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(MetaConfigError);
      expect((e as Error).message).toContain("META_ACCESS_TOKEN");
      expect((e as Error).message).toContain("META_AD_ACCOUNT_ID");
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- config`
Expected: FAIL — cannot resolve `./config`.

- [ ] **Step 3: Implement `src/lib/meta/config.ts`**

```ts
export interface MetaConfig {
  accessToken: string;
  adAccountId: string;
  apiVersion: string;
}

export class MetaConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaConfigError";
  }
}

const DEFAULT_API_VERSION = "v23.0";

export function getMetaConfig(
  env: Record<string, string | undefined> = process.env,
): MetaConfig {
  const missing: string[] = [];
  const accessToken = env.META_ACCESS_TOKEN;
  const adAccountId = env.META_AD_ACCOUNT_ID;
  if (!accessToken) missing.push("META_ACCESS_TOKEN");
  if (!adAccountId) missing.push("META_AD_ACCOUNT_ID");
  if (missing.length > 0) {
    throw new MetaConfigError(
      `Thiếu biến môi trường: ${missing.join(", ")}. Xem .env.example.`,
    );
  }
  return {
    accessToken: accessToken as string,
    adAccountId: adAccountId as string,
    apiVersion: env.META_API_VERSION || DEFAULT_API_VERSION,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- config`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/meta/config.ts src/lib/meta/config.test.ts
git commit -m "feat: add Meta config loader with env validation"
```

---

### Task 6: Graph API client

**Files:**
- Create: `src/lib/meta/client.ts`
- Test: `src/lib/meta/client.test.ts`

**Interfaces:**
- Consumes: `MetaConfig` from `./config`; `RawInsight`, `InsightLevel` from `./types`.
- Produces:
  - `interface FetchInsightsParams { level: InsightLevel; since: string; until: string; parentId?: string; timeIncrement?: number }`
  - `class MetaApiError extends Error { constructor(message: string, public code?: number) }`
  - `async function fetchInsights(params: FetchInsightsParams, config: MetaConfig, fetchImpl?: typeof fetch): Promise<RawInsight[]>`
  - `buildInsightsUrl(params: FetchInsightsParams, config: MetaConfig): string` (exported for testing).

Behavior: builds `https://graph.facebook.com/{version}/{accountId}/insights` with query params `access_token`, `level`, `fields`, `time_range={"since","until"}`, optional `time_increment`, and optional `filtering` (when `parentId` is set: `campaign.id` for `adset` level, `adset.id` for `ad` level). On non-OK or a body containing `error`, throw `MetaApiError` with the Graph error message + code. On success, return `body.data` (array, possibly empty).

- [ ] **Step 1: Write the failing test**

`src/lib/meta/client.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { buildInsightsUrl, fetchInsights, MetaApiError } from "./client";
import type { MetaConfig } from "./config";

const config: MetaConfig = {
  accessToken: "tok",
  adAccountId: "act_1",
  apiVersion: "v23.0",
};

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe("buildInsightsUrl", () => {
  it("targets the account insights edge with core params", () => {
    const url = buildInsightsUrl(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      config,
    );
    expect(url).toContain("/v23.0/act_1/insights");
    expect(url).toContain("access_token=tok");
    expect(url).toContain("level=campaign");
    expect(decodeURIComponent(url)).toContain('"since":"2026-06-01"');
    expect(decodeURIComponent(url)).toContain('"until":"2026-06-07"');
  });

  it("adds time_increment when provided", () => {
    const url = buildInsightsUrl(
      { level: "account", since: "2026-06-01", until: "2026-06-07", timeIncrement: 1 },
      config,
    );
    expect(url).toContain("time_increment=1");
  });

  it("filters by campaign.id for adset level with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "adset", since: "2026-06-01", until: "2026-06-07", parentId: "c1" },
      config,
    );
    expect(decodeURIComponent(url)).toContain('"field":"campaign.id"');
    expect(decodeURIComponent(url)).toContain('"value":["c1"]');
  });

  it("filters by adset.id for ad level with a parentId", () => {
    const url = buildInsightsUrl(
      { level: "ad", since: "2026-06-01", until: "2026-06-07", parentId: "a1" },
      config,
    );
    expect(decodeURIComponent(url)).toContain('"field":"adset.id"');
  });
});

describe("fetchInsights", () => {
  it("returns the data array on success", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ data: [{ campaign_id: "c1", spend: "10" }] }),
    );
    const rows = await fetchInsights(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      config,
      fetchImpl as unknown as typeof fetch,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].campaign_id).toBe("c1");
  });

  it("throws MetaApiError when the body carries an error", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ error: { message: "Invalid token", code: 190 } }, false, 400),
    );
    await expect(
      fetchInsights(
        { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
        config,
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toBeInstanceOf(MetaApiError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- client`
Expected: FAIL — cannot resolve `./client`.

- [ ] **Step 3: Implement `src/lib/meta/client.ts`**

```ts
import type { MetaConfig } from "./config";
import type { InsightLevel, RawInsight } from "./types";

const FIELDS_BY_LEVEL: Record<InsightLevel, string[]> = {
  account: ["account_id", "account_name"],
  campaign: ["campaign_id", "campaign_name"],
  adset: ["adset_id", "adset_name"],
  ad: ["ad_id", "ad_name"],
};

const BASE_FIELDS = ["spend", "impressions", "clicks", "actions", "action_values"];

const PARENT_FILTER_FIELD: Partial<Record<InsightLevel, string>> = {
  adset: "campaign.id",
  ad: "adset.id",
};

export interface FetchInsightsParams {
  level: InsightLevel;
  since: string;
  until: string;
  parentId?: string;
  timeIncrement?: number;
}

export class MetaApiError extends Error {
  constructor(
    message: string,
    public code?: number,
  ) {
    super(message);
    this.name = "MetaApiError";
  }
}

export function buildInsightsUrl(
  params: FetchInsightsParams,
  config: MetaConfig,
): string {
  const base = `https://graph.facebook.com/${config.apiVersion}/${config.adAccountId}/insights`;
  const fields = [...FIELDS_BY_LEVEL[params.level], ...BASE_FIELDS];
  const query = new URLSearchParams({
    access_token: config.accessToken,
    level: params.level,
    fields: fields.join(","),
    time_range: JSON.stringify({ since: params.since, until: params.until }),
    limit: "500",
  });
  if (params.timeIncrement) {
    query.set("time_increment", String(params.timeIncrement));
  }
  const filterField = params.parentId ? PARENT_FILTER_FIELD[params.level] : undefined;
  if (filterField && params.parentId) {
    query.set(
      "filtering",
      JSON.stringify([
        { field: filterField, operator: "IN", value: [params.parentId] },
      ]),
    );
  }
  return `${base}?${query.toString()}`;
}

export async function fetchInsights(
  params: FetchInsightsParams,
  config: MetaConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<RawInsight[]> {
  const url = buildInsightsUrl(params, config);
  let body: { data?: RawInsight[]; error?: { message: string; code?: number } };
  let response: Response;
  try {
    response = await fetchImpl(url);
    body = await response.json();
  } catch (e) {
    throw new MetaApiError(
      `Không gọi được Meta API: ${(e as Error).message}`,
    );
  }
  if (!response.ok || body.error) {
    throw new MetaApiError(
      body.error?.message ?? `Meta API trả lỗi (HTTP ${response.status})`,
      body.error?.code,
    );
  }
  return body.data ?? [];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- client`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/meta/client.ts src/lib/meta/client.test.ts
git commit -m "feat: add Meta Graph API insights client"
```

---

### Task 7: TTL cache

**Files:**
- Create: `src/lib/cache.ts`
- Test: `src/lib/cache.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `interface TtlCache<T> { getOrSet(key: string, producer: () => Promise<T>): Promise<T> }`
  - `function createTtlCache<T>(ttlMs: number, now?: () => number): TtlCache<T>` — `now` defaults to `Date.now`; injectable for tests. A cached entry older than `ttlMs` is recomputed.

- [ ] **Step 1: Write the failing test**

`src/lib/cache.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { createTtlCache } from "./cache";

describe("createTtlCache", () => {
  it("computes once and serves cached value within TTL", async () => {
    let clock = 1000;
    const cache = createTtlCache<number>(5000, () => clock);
    const producer = vi.fn().mockResolvedValue(42);

    expect(await cache.getOrSet("k", producer)).toBe(42);
    clock = 3000; // still within 5000ms TTL
    expect(await cache.getOrSet("k", producer)).toBe(42);
    expect(producer).toHaveBeenCalledTimes(1);
  });

  it("recomputes after the TTL expires", async () => {
    let clock = 1000;
    const cache = createTtlCache<number>(5000, () => clock);
    const producer = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    expect(await cache.getOrSet("k", producer)).toBe(1);
    clock = 7000; // beyond TTL
    expect(await cache.getOrSet("k", producer)).toBe(2);
    expect(producer).toHaveBeenCalledTimes(2);
  });

  it("keys entries independently", async () => {
    const cache = createTtlCache<string>(5000, () => 0);
    expect(await cache.getOrSet("a", async () => "A")).toBe("A");
    expect(await cache.getOrSet("b", async () => "B")).toBe("B");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- cache`
Expected: FAIL — cannot resolve `./cache`.

- [ ] **Step 3: Implement `src/lib/cache.ts`**

```ts
interface Entry<T> {
  value: T;
  storedAt: number;
}

export interface TtlCache<T> {
  getOrSet(key: string, producer: () => Promise<T>): Promise<T>;
}

export function createTtlCache<T>(
  ttlMs: number,
  now: () => number = Date.now,
): TtlCache<T> {
  const store = new Map<string, Entry<T>>();
  return {
    async getOrSet(key, producer) {
      const existing = store.get(key);
      if (existing && now() - existing.storedAt < ttlMs) {
        return existing.value;
      }
      const value = await producer();
      store.set(key, { value, storedAt: now() });
      return value;
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- cache`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/cache.ts src/lib/cache.test.ts
git commit -m "feat: add generic TTL cache with injectable clock"
```

---

### Task 8: `/api/insights` route handler

**Files:**
- Create: `src/app/api/insights/route.ts`
- Test: `src/app/api/insights/route.test.ts`

**Interfaces:**
- Consumes: `getMetaConfig`/`MetaConfigError` (config), `fetchInsights`/`MetaApiError` (client), `buildInsightsResponse` (normalize), `createTtlCache` (cache), `InsightLevel` (types).
- Produces: `GET(request: Request): Promise<Response>`.

Behavior: parse query params `level` (default `"campaign"`, validated against the four allowed values → 400 on invalid), `since`, `until` (both required → 400 if missing), `parentId` (optional). Build a cache key from `(level, since, until, parentId)`. Inside the cache producer: load config, fetch raw insights, normalize. Return `InsightsResponse` JSON. Map `MetaConfigError` → 500 with `{ error, kind: "config" }`; `MetaApiError` → 502 with `{ error, kind: "meta", code }`.

To keep the handler testable without real network/env, the data-loading core is a separate exported function `loadInsights(params, deps)` where `deps` defaults to the real implementations; the test passes fakes.

- [ ] **Step 1: Write the failing test**

`src/app/api/insights/route.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { GET } from "./route";

function req(url: string): Request {
  return new Request(`http://localhost${url}`);
}

describe("GET /api/insights", () => {
  it("400s when since/until are missing", async () => {
    const res = await GET(req("/api/insights?level=campaign"));
    expect(res.status).toBe(400);
  });

  it("400s on an invalid level", async () => {
    const res = await GET(
      req("/api/insights?level=banana&since=2026-06-01&until=2026-06-07"),
    );
    expect(res.status).toBe(400);
  });
});
```

(The happy path and error-mapping are covered by a `loadInsights` unit test below, which can inject fakes; the `GET` smoke tests above guard request validation without env.)

`src/app/api/insights/loadInsights.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { loadInsights } from "./route";

const deps = {
  getMetaConfig: () => ({ accessToken: "t", adAccountId: "act_1", apiVersion: "v23.0" }),
  fetchInsights: vi.fn().mockResolvedValue([
    { campaign_id: "c1", campaign_name: "A", spend: "100", impressions: "1000", clicks: "50" },
  ]),
};

describe("loadInsights", () => {
  it("returns a normalized response with totals", async () => {
    const res = await loadInsights(
      { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
      deps,
    );
    expect(res.rows).toHaveLength(1);
    expect(res.totals.spend).toBe(100);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- insights`
Expected: FAIL — cannot resolve `./route`.

- [ ] **Step 3: Implement `src/app/api/insights/route.ts`**

```ts
import { getMetaConfig, MetaConfigError, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights, MetaApiError } from "@/lib/meta/client";
import { buildInsightsResponse } from "@/lib/meta/normalize";
import { createTtlCache } from "@/lib/cache";
import type { InsightLevel, InsightsResponse } from "@/lib/meta/types";

const LEVELS: InsightLevel[] = ["account", "campaign", "adset", "ad"];
const cache = createTtlCache<InsightsResponse>(5 * 60 * 1000);

export interface LoadInsightsParams {
  level: InsightLevel;
  since: string;
  until: string;
  parentId?: string;
}

export interface LoadInsightsDeps {
  getMetaConfig: () => MetaConfig;
  fetchInsights: typeof fetchInsights;
}

const defaultDeps: LoadInsightsDeps = { getMetaConfig, fetchInsights };

export async function loadInsights(
  params: LoadInsightsParams,
  deps: LoadInsightsDeps = defaultDeps,
): Promise<InsightsResponse> {
  const config = deps.getMetaConfig();
  const raws = await deps.fetchInsights(
    { level: params.level, since: params.since, until: params.until, parentId: params.parentId },
    config,
  );
  return buildInsightsResponse(raws, params.level);
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const levelParam = url.searchParams.get("level") ?? "campaign";
  const since = url.searchParams.get("since");
  const until = url.searchParams.get("until");
  const parentId = url.searchParams.get("parentId") ?? undefined;

  if (!LEVELS.includes(levelParam as InsightLevel)) {
    return Response.json({ error: `level không hợp lệ: ${levelParam}` }, { status: 400 });
  }
  if (!since || !until) {
    return Response.json({ error: "Thiếu tham số since/until" }, { status: 400 });
  }

  const level = levelParam as InsightLevel;
  const key = `${level}|${since}|${until}|${parentId ?? ""}`;
  try {
    const data = await cache.getOrSet(key, () =>
      loadInsights({ level, since, until, parentId }),
    );
    return Response.json(data);
  } catch (e) {
    if (e instanceof MetaConfigError) {
      return Response.json({ error: e.message, kind: "config" }, { status: 500 });
    }
    if (e instanceof MetaApiError) {
      return Response.json({ error: e.message, kind: "meta", code: e.code }, { status: 502 });
    }
    return Response.json({ error: (e as Error).message, kind: "unknown" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- insights`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/insights/route.ts src/app/api/insights/route.test.ts src/app/api/insights/loadInsights.test.ts
git commit -m "feat: add /api/insights route handler"
```

---

### Task 9: `/api/timeseries` route handler

**Files:**
- Create: `src/app/api/timeseries/route.ts`
- Test: `src/app/api/timeseries/route.test.ts`

**Interfaces:**
- Consumes: `getMetaConfig`/`MetaConfigError`, `fetchInsights`/`MetaApiError`, `buildTimeSeries`, `createTtlCache`, `MetaConfig`, `TimeSeriesResponse`.
- Produces: `GET(request: Request): Promise<Response>` and `loadTimeSeries(params, deps)`.

Behavior: requires `since`/`until` (400 if missing). Always calls `fetchInsights` with `level: "account"` and `timeIncrement: 1`. Returns `TimeSeriesResponse`. Same error mapping as Task 8. Cache key `(since, until)`.

- [ ] **Step 1: Write the failing test**

`src/app/api/timeseries/route.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { GET, loadTimeSeries } from "./route";

function req(url: string): Request {
  return new Request(`http://localhost${url}`);
}

describe("GET /api/timeseries", () => {
  it("400s when since/until are missing", async () => {
    const res = await GET(req("/api/timeseries"));
    expect(res.status).toBe(400);
  });
});

describe("loadTimeSeries", () => {
  it("requests account level with daily increment and sorts points", async () => {
    const fetchInsights = vi.fn().mockResolvedValue([
      { date_start: "2026-06-02", spend: "20", impressions: "200", clicks: "10" },
      { date_start: "2026-06-01", spend: "10", impressions: "100", clicks: "5" },
    ]);
    const res = await loadTimeSeries(
      { since: "2026-06-01", until: "2026-06-02" },
      {
        getMetaConfig: () => ({ accessToken: "t", adAccountId: "act_1", apiVersion: "v23.0" }),
        fetchInsights,
      },
    );
    expect(fetchInsights).toHaveBeenCalledWith(
      expect.objectContaining({ level: "account", timeIncrement: 1 }),
      expect.anything(),
    );
    expect(res.points.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-02"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- timeseries`
Expected: FAIL — cannot resolve `./route`.

- [ ] **Step 3: Implement `src/app/api/timeseries/route.ts`**

```ts
import { getMetaConfig, MetaConfigError, type MetaConfig } from "@/lib/meta/config";
import { fetchInsights, MetaApiError } from "@/lib/meta/client";
import { buildTimeSeries } from "@/lib/meta/normalize";
import { createTtlCache } from "@/lib/cache";
import type { TimeSeriesResponse } from "@/lib/meta/types";

const cache = createTtlCache<TimeSeriesResponse>(5 * 60 * 1000);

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

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const since = url.searchParams.get("since");
  const until = url.searchParams.get("until");
  if (!since || !until) {
    return Response.json({ error: "Thiếu tham số since/until" }, { status: 400 });
  }
  const key = `${since}|${until}`;
  try {
    const data = await cache.getOrSet(key, () => loadTimeSeries({ since, until }));
    return Response.json(data);
  } catch (e) {
    if (e instanceof MetaConfigError) {
      return Response.json({ error: e.message, kind: "config" }, { status: 500 });
    }
    if (e instanceof MetaApiError) {
      return Response.json({ error: e.message, kind: "meta", code: e.code }, { status: 502 });
    }
    return Response.json({ error: (e as Error).message, kind: "unknown" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- timeseries`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/timeseries/route.ts src/app/api/timeseries/route.test.ts
git commit -m "feat: add /api/timeseries route handler"
```

---

### Task 10: DateRangePicker component

**Files:**
- Create: `src/components/DateRangePicker.tsx`, `src/lib/dateRanges.ts`
- Test: `src/lib/dateRanges.test.ts`, `src/components/DateRangePicker.test.tsx`

**Interfaces:**
- Produces (in `dateRanges.ts`):
  - `interface DateRange { since: string; until: string }` (YYYY-MM-DD)
  - `type PresetKey = "today" | "last7" | "last30" | "thisMonth"`
  - `function presetRange(key: PresetKey, today: Date): DateRange` — pure, takes `today` so it is testable. `last7` = today minus 6 days .. today (7 inclusive days). `last30` = today minus 29 days .. today. `thisMonth` = first of month .. today.
- Produces (in `DateRangePicker.tsx`), a Client Component:
  - `interface DateRangePickerProps { value: DateRange; onChange: (range: DateRange) => void }`
  - Default export `DateRangePicker`. Renders preset buttons (Hôm nay / 7 ngày / 30 ngày / Tháng này) and two `<input type="date">` for custom since/until. Clicking a preset or editing a date calls `onChange`.

- [ ] **Step 1: Write the failing test for `dateRanges`**

`src/lib/dateRanges.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { presetRange } from "./dateRanges";

const today = new Date("2026-06-30T12:00:00Z");

describe("presetRange", () => {
  it("today is a single day", () => {
    expect(presetRange("today", today)).toEqual({ since: "2026-06-30", until: "2026-06-30" });
  });
  it("last7 covers 7 inclusive days", () => {
    expect(presetRange("last7", today)).toEqual({ since: "2026-06-24", until: "2026-06-30" });
  });
  it("last30 covers 30 inclusive days", () => {
    expect(presetRange("last30", today)).toEqual({ since: "2026-06-01", until: "2026-06-30" });
  });
  it("thisMonth runs from the 1st to today", () => {
    expect(presetRange("thisMonth", today)).toEqual({ since: "2026-06-01", until: "2026-06-30" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- dateRanges`
Expected: FAIL — cannot resolve `./dateRanges`.

- [ ] **Step 3: Implement `src/lib/dateRanges.ts`**

```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- dateRanges`
Expected: PASS (4 tests).

- [ ] **Step 5: Write the failing component test**

`src/components/DateRangePicker.test.tsx`:
```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import DateRangePicker from "./DateRangePicker";

describe("DateRangePicker", () => {
  it("emits a range when a preset is clicked", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker value={{ since: "2026-06-01", until: "2026-06-30" }} onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hôm nay" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const arg = onChange.mock.calls[0][0];
    expect(arg.since).toBe(arg.until); // single day
  });

  it("emits when the since date input changes", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker value={{ since: "2026-06-01", until: "2026-06-30" }} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-06-10" } });
    expect(onChange).toHaveBeenCalledWith({ since: "2026-06-10", until: "2026-06-30" });
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test -- DateRangePicker`
Expected: FAIL — cannot resolve `./DateRangePicker`.

- [ ] **Step 7: Implement `src/components/DateRangePicker.tsx`**

```tsx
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
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test -- DateRangePicker`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/lib/dateRanges.ts src/lib/dateRanges.test.ts src/components/DateRangePicker.tsx src/components/DateRangePicker.test.tsx
git commit -m "feat: add date range presets and DateRangePicker"
```

---

### Task 11: KpiCards component

**Files:**
- Create: `src/components/KpiCards.tsx`
- Test: `src/components/KpiCards.test.tsx`

**Interfaces:**
- Consumes: `MetricRow` from `@/lib/meta/types`; formatters from `@/lib/format`.
- Produces: `interface KpiCardsProps { totals: MetricRow }`, default export `KpiCards`. Renders seven labeled cards: Chi tiêu (currency), Hiển thị (number), Lượt click (number), CTR (percent), CPC (currency-ish decimal), Chuyển đổi (number), ROAS (decimal). Each card shows the Vietnamese label and formatted value.

- [ ] **Step 1: Write the failing test**

`src/components/KpiCards.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import KpiCards from "./KpiCards";
import type { MetricRow } from "@/lib/meta/types";

const totals: MetricRow = {
  id: "totals",
  name: "Totals",
  spend: 1234,
  impressions: 100000,
  clicks: 2000,
  conversions: 50,
  conversionValue: 6000,
  ctr: 0.02,
  cpc: 0.617,
  roas: 4.86,
};

describe("KpiCards", () => {
  it("renders labels and formatted values", () => {
    render(<KpiCards totals={totals} />);
    expect(screen.getByText("Chi tiêu")).toBeInTheDocument();
    expect(screen.getByText("$1,234")).toBeInTheDocument();
    expect(screen.getByText("CTR")).toBeInTheDocument();
    expect(screen.getByText("2.00%")).toBeInTheDocument();
    expect(screen.getByText("ROAS")).toBeInTheDocument();
    expect(screen.getByText("4.86")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- KpiCards`
Expected: FAIL — cannot resolve `./KpiCards`.

- [ ] **Step 3: Implement `src/components/KpiCards.tsx`**

```tsx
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- KpiCards`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/KpiCards.tsx src/components/KpiCards.test.tsx
git commit -m "feat: add KPI overview cards"
```

---

### Task 12: BreakdownTable component

**Files:**
- Create: `src/components/BreakdownTable.tsx`
- Test: `src/components/BreakdownTable.test.tsx`

**Interfaces:**
- Consumes: `MetricRow` from `@/lib/meta/types`; formatters from `@/lib/format`.
- Produces:
  - `interface BreakdownTableProps { rows: MetricRow[]; title: string; onRowClick?: (row: MetricRow) => void }`
  - Default export `BreakdownTable`. Renders a `<table>` with a caption/title and columns: Tên, Chi tiêu, Hiển thị, Click, CTR, CPC, Chuyển đổi, ROAS. When `onRowClick` is provided, each row is a clickable button-row invoking it. Rows render formatted values.

- [ ] **Step 1: Write the failing test**

`src/components/BreakdownTable.test.tsx`:
```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BreakdownTable from "./BreakdownTable";
import type { MetricRow } from "@/lib/meta/types";

const rows: MetricRow[] = [
  {
    id: "c1", name: "Spring Sale", spend: 100, impressions: 1000, clicks: 50,
    conversions: 10, conversionValue: 300, ctr: 0.05, cpc: 2, roas: 3,
  },
];

describe("BreakdownTable", () => {
  it("renders title, row name and formatted spend", () => {
    render(<BreakdownTable title="Chiến dịch" rows={rows} />);
    expect(screen.getByText("Chiến dịch")).toBeInTheDocument();
    expect(screen.getByText("Spring Sale")).toBeInTheDocument();
    expect(screen.getByText("$100")).toBeInTheDocument();
  });

  it("calls onRowClick with the row when a row is clicked", () => {
    const onRowClick = vi.fn();
    render(<BreakdownTable title="Chiến dịch" rows={rows} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByText("Spring Sale"));
    expect(onRowClick).toHaveBeenCalledWith(rows[0]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- BreakdownTable`
Expected: FAIL — cannot resolve `./BreakdownTable`.

- [ ] **Step 3: Implement `src/components/BreakdownTable.tsx`**

```tsx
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- BreakdownTable`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/BreakdownTable.tsx src/components/BreakdownTable.test.tsx
git commit -m "feat: add reusable BreakdownTable"
```

---

### Task 13: TimeSeriesChart component

**Files:**
- Create: `src/components/TimeSeriesChart.tsx`
- Test: `src/components/TimeSeriesChart.test.tsx`

**Interfaces:**
- Consumes: `TimeSeriesPoint` from `@/lib/meta/types`; Recharts.
- Produces: `interface TimeSeriesChartProps { points: TimeSeriesPoint[]; metric?: keyof Pick<TimeSeriesPoint, "spend" | "clicks" | "impressions"> }`, default export `TimeSeriesChart`. Renders a Recharts `LineChart` of the chosen metric (default `"spend"`) over `date`. Recharts needs a sized container; wrap in `ResponsiveContainer` with a fixed height.

Note: Recharts renders an SVG that is unreliable to assert on in jsdom, so the test is a render-smoke test plus an empty-state check (a Vietnamese "Không có dữ liệu" message when `points` is empty).

- [ ] **Step 1: Write the failing test**

`src/components/TimeSeriesChart.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TimeSeriesChart from "./TimeSeriesChart";
import type { TimeSeriesPoint } from "@/lib/meta/types";

const points: TimeSeriesPoint[] = [
  { date: "2026-06-01", spend: 10, impressions: 100, clicks: 5, conversions: 1, conversionValue: 30, ctr: 0.05, cpc: 2, roas: 3 },
];

describe("TimeSeriesChart", () => {
  it("renders without crashing when given points", () => {
    const { container } = render(<TimeSeriesChart points={points} />);
    expect(container).toBeTruthy();
  });

  it("shows an empty-state message when there are no points", () => {
    render(<TimeSeriesChart points={[]} />);
    expect(screen.getByText("Không có dữ liệu")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- TimeSeriesChart`
Expected: FAIL — cannot resolve `./TimeSeriesChart`.

- [ ] **Step 3: Implement `src/components/TimeSeriesChart.tsx`**

```tsx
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- TimeSeriesChart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/TimeSeriesChart.tsx src/components/TimeSeriesChart.test.tsx
git commit -m "feat: add daily time-series chart"
```

---

### Task 14: Dashboard page wiring

**Files:**
- Create: `src/app/page.tsx`, `src/lib/api.ts`
- Test: `src/lib/api.test.ts`

**Interfaces:**
- Consumes: all components from Tasks 10-13; `DateRange`/`presetRange` from `@/lib/dateRanges`; types from `@/lib/meta/types`.
- Produces (in `api.ts`, browser-side fetch helpers):
  - `async function getInsights(params: { level: InsightLevel; since: string; until: string; parentId?: string }, fetchImpl?: typeof fetch): Promise<InsightsResponse>`
  - `async function getTimeSeries(range: { since: string; until: string }, fetchImpl?: typeof fetch): Promise<TimeSeriesResponse>`
  - Both build the query string, call the internal endpoint, and throw `Error(body.error)` on a non-OK response.
- Produces (in `page.tsx`), a Client Component (`"use client"`) default export `DashboardPage`:
  - Holds state: current `DateRange` (init `presetRange("last30", new Date())`), drill-down stack (`{ level, parentId, parentName }`), fetched insights, time-series, and an error string.
  - On range or drill-down change, fetches `/api/insights` (current level) and `/api/timeseries`.
  - Renders: `<h1>`, `DateRangePicker`, error banner (if any), `KpiCards` (from insights `totals`), `TimeSeriesChart`, breadcrumb for drill-down, `BreakdownTable`. Clicking a campaign row pushes `adset`; clicking an adset row pushes `ad`; ad level rows are not clickable. A "← Quay lại" button pops the stack.

- [ ] **Step 1: Write the failing test for `api.ts`**

`src/lib/api.test.ts`:
```ts
import { describe, it, expect, vi } from "vitest";
import { getInsights, getTimeSeries } from "./api";

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe("getInsights", () => {
  it("builds the query and returns parsed JSON", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse({ rows: [], totals: { id: "totals" } }),
    );
    await getInsights(
      { level: "adset", since: "2026-06-01", until: "2026-06-07", parentId: "c1" },
      fetchImpl as unknown as typeof fetch,
    );
    const calledUrl = (fetchImpl.mock.calls[0][0] as string);
    expect(calledUrl).toContain("/api/insights?");
    expect(calledUrl).toContain("level=adset");
    expect(calledUrl).toContain("parentId=c1");
  });

  it("throws with the server error message on failure", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ error: "boom" }, false));
    await expect(
      getInsights(
        { level: "campaign", since: "2026-06-01", until: "2026-06-07" },
        fetchImpl as unknown as typeof fetch,
      ),
    ).rejects.toThrow("boom");
  });
});

describe("getTimeSeries", () => {
  it("requests /api/timeseries with the range", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ points: [] }));
    await getTimeSeries(
      { since: "2026-06-01", until: "2026-06-07" },
      fetchImpl as unknown as typeof fetch,
    );
    const calledUrl = (fetchImpl.mock.calls[0][0] as string);
    expect(calledUrl).toContain("/api/timeseries?");
    expect(calledUrl).toContain("since=2026-06-01");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- api`
Expected: FAIL — cannot resolve `./api`.

- [ ] **Step 3: Implement `src/lib/api.ts`**

```ts
import type {
  InsightLevel,
  InsightsResponse,
  TimeSeriesResponse,
} from "@/lib/meta/types";

async function getJson<T>(url: string, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(url);
  const body = await res.json();
  if (!res.ok) {
    throw new Error((body as { error?: string }).error ?? "Yêu cầu thất bại");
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- api`
Expected: PASS.

- [ ] **Step 5: Implement `src/app/page.tsx`**

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import DateRangePicker from "@/components/DateRangePicker";
import KpiCards from "@/components/KpiCards";
import BreakdownTable from "@/components/BreakdownTable";
import TimeSeriesChart from "@/components/TimeSeriesChart";
import { getInsights, getTimeSeries } from "@/lib/api";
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
  const [error, setError] = useState<string | null>(null);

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
      setError((e as Error).message);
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

      {error && (
        <div style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", borderRadius: 8, padding: 12, margin: "16px 0" }}>
          Không tải được dữ liệu: {error}
        </div>
      )}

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
```

- [ ] **Step 6: Build and typecheck**

Run: `npx tsc --noEmit && npm run build`
Expected: type-check passes; Next.js build succeeds.

- [ ] **Step 7: Run the full test suite**

Run: `npm test`
Expected: all tests PASS.

- [ ] **Step 8: Commit**

```bash
git add src/app/page.tsx src/lib/api.ts src/lib/api.test.ts
git commit -m "feat: wire dashboard page with drill-down and charts"
```

---

### Task 15: README + manual verification

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: the finished app.
- Produces: setup/run docs. No code.

- [ ] **Step 1: Replace `README.md`**

```markdown
# Facebook Ads Reporter

Dashboard báo cáo hiệu suất Meta Ads (Facebook/Instagram), đọc trực tiếp từ Meta
Marketing API. Next.js full-stack, không cần database.

## Cấu hình

Copy `.env.example` thành `.env.local` và điền:

- `META_ACCESS_TOKEN` — access token Marketing API (server-only).
- `META_AD_ACCOUNT_ID` — id ad account, dạng `act_XXXXXXXX`.
- `META_API_VERSION` — (tùy chọn) phiên bản Graph API, mặc định `v23.0`.

## Chạy

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # chạy test
npm run build    # build production
```

## Kiến trúc

- `src/lib/meta/` — config, Graph API client, normalization, metric math.
- `src/app/api/insights`, `src/app/api/timeseries` — route handlers (server-only, đọc token, cache 5 phút).
- `src/components/` — UI: DateRangePicker, KpiCards, BreakdownTable, TimeSeriesChart.
- `src/app/page.tsx` — dashboard, drill-down campaign → adset → ad.
```

- [ ] **Step 2: Manual verification (with real credentials)**

Run: `npm run dev`, open `http://localhost:3000`.
Expected (with valid `.env.local`): KPI cards, daily spend chart, and the campaign table populate; clicking a campaign drills into its ad sets, then ads; the date presets refetch.
Expected (without env): the error banner shows the "Thiếu biến môi trường" message rather than crashing.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document setup and architecture"
```

---

## Self-Review

**Spec coverage:**
- Read-only reporting dashboard → Tasks 11-14. ✓
- Meta Marketing API direct → Task 6 client. ✓
- Account/campaign/adset/ad levels → `InsightLevel`, drill-down in Task 14. ✓
- Time-series chart → Tasks 9, 13. ✓
- Next.js full-stack → Task 1 scaffold. ✓
- Direct calls + ~5min in-memory cache, no DB → Task 7 cache, used in Tasks 8-9. ✓
- Single account, fixed token via env → Task 5 config. ✓
- Token server-only → token read only in `lib/meta/config` consumed by route handlers; browser uses `lib/api` → internal endpoints. ✓
- Derived metrics computed locally, divide-by-zero guarded → Task 3. ✓
- Missing-env friendly message → `MetaConfigError` → 500 `kind:"config"` → page error banner (Tasks 5, 8, 14). ✓
- Token/rate-limit errors → `MetaApiError` → 502 → banner (Tasks 6, 8-9, 14). ✓
- `.env.example`, token not committed → Tasks 1, 15 + `.gitignore`. ✓
- Unit tests for normalize + metrics; route handlers with mocked client; Vitest → Tasks 3-9. ✓

**Placeholder scan:** No TBD/TODO; every code step shows complete code. ✓

**Type consistency:** `MetricRow`, `InsightsResponse`, `TimeSeriesResponse`, `InsightLevel`, `DateRange` defined once and reused with matching shapes across tasks. `fetchInsights`/`getMetaConfig` signatures match between definition (Tasks 5-6) and DI usage (Tasks 8-9). `getInsights`/`getTimeSeries` (Task 14) match endpoint contracts (Tasks 8-9). ✓
