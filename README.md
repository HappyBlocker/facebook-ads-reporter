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
