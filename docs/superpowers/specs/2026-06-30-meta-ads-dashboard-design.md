# Meta Ads Reporting Dashboard — Design

**Date:** 2026-06-30
**Status:** Approved (design), pending implementation plan

## Mục tiêu

Một web dashboard hiển thị báo cáo hiệu suất quảng cáo Meta Ads (Facebook/Instagram
Ads), đọc dữ liệu trực tiếp từ Meta Marketing API. Trọng tâm là **xem báo cáo** —
không quản lý/tối ưu campaign, không gửi báo cáo định kỳ trong phạm vi này.

## Quyết định đã chốt

| Hạng mục | Quyết định |
|----------|-----------|
| Mục đích | Dashboard báo cáo (read-only) |
| Nguồn dữ liệu | Meta Marketing API trực tiếp (Graph API) |
| Nội dung | Tổng quan tài khoản + theo Campaign + Ad Set/Ad + biểu đồ theo thời gian |
| Tech stack | Next.js full-stack (App Router, React) |
| Lưu trữ | Gọi trực tiếp, cache ngắn in-memory (~5 phút), không dùng database |
| Phạm vi | 1 ad account, 1 người dùng, access token cố định qua env |

## Kiến trúc tổng thể

Một app Next.js (App Router) đóng cả vai backend và frontend.

```
Browser (React UI)
   │  fetch /api/insights?level=campaign&since=...&until=...
   ▼
Next.js Route Handlers (server)  ──►  Meta Graph API (Marketing API)
   │  - đọc META_ACCESS_TOKEN, META_AD_ACCOUNT_ID từ env (server-only)
   │  - cache ngắn (in-memory, ~5 phút)
   ▼
Trả JSON đã chuẩn hoá về cho UI
```

**Nguyên tắc bảo mật cốt lõi:** access token chỉ tồn tại ở server (biến môi
trường), không bao giờ gửi xuống browser. UI chỉ gọi các API nội bộ `/api/...`.

### Các tầng

- `lib/meta/` — client gọi Graph API, chuẩn hoá response, tính chỉ số dẫn xuất
  (CTR, CPC, ROAS…). Tầng này không biết gì về HTTP route hay React.
- `app/api/` — route handlers mỏng: validate query, gọi `lib/meta`, áp cache,
  trả JSON. Không chứa logic tính toán.
- `app/` + `components/` — UI dashboard. Nhận data qua props/fetch, không gọi
  Graph API trực tiếp.

## Màn hình & Component UI

Một trang dashboard chính (`/`):

- **Thanh điều khiển toàn cục:** chọn khoảng thời gian — preset (Hôm nay, 7 ngày,
  30 ngày, Tháng này) + tùy chọn custom range. Ad account cố định nên không cần
  bộ chọn account.
- **Hàng thẻ KPI tổng quan:** Spend, Impressions, Clicks, CTR, CPC, Conversions,
  ROAS — số tổng theo khoảng thời gian đã chọn.
- **Biểu đồ theo thời gian:** line/bar chart các chỉ số chính theo ngày (Recharts).
- **Bảng phân cấp (drill-down):** mặc định hiện danh sách Campaigns; click 1
  campaign → xem các Ad Set của nó; click tiếp → xem các Ad. Mỗi bảng có cột chỉ
  số và sắp xếp được.

### Component

| Component | Trách nhiệm |
|-----------|-------------|
| `DateRangePicker` | Chọn khoảng thời gian, phát ra `{since, until}` |
| `KpiCards` | Hiển thị hàng thẻ chỉ số tổng quan từ data tổng |
| `TimeSeriesChart` | Vẽ biểu đồ theo ngày từ dữ liệu time-series |
| `BreakdownTable` | Bảng dùng lại cho cả 3 cấp (campaign/adset/ad), hỗ trợ drill-down + sort |

Mỗi component một trách nhiệm rõ ràng, nhận dữ liệu qua props.

## Luồng dữ liệu & API nội bộ

### Endpoints

- `GET /api/insights?level={account|campaign|adset|ad}&since&until&parentId`
  → mảng dòng dữ liệu đã chuẩn hoá + đối tượng tổng (`totals`).
  `parentId` dùng để lọc con khi drill-down (vd adset của 1 campaign).
- `GET /api/timeseries?since&until`
  → dữ liệu theo ngày (mỗi phần tử = 1 ngày) phục vụ chart.

### Gọi Graph API

Server gọi endpoint `/{ad-account-id}/insights` với:
- `fields=spend,impressions,clicks,actions,action_values,...`
- `level` tương ứng (account/campaign/adset/ad)
- `time_range={since,until}`
- `time_increment=1` cho endpoint time-series

`lib/meta` **tự tính** các chỉ số dẫn xuất (CTR = clicks/impressions, CPC =
spend/clicks, ROAS = conversion value/spend) thay vì dựa vào số Meta trả sẵn, để
đảm bảo nhất quán và xử lý chia cho 0.

### Cache

Cache in-memory theo key `(level, since, until, parentId)` với TTL ~5 phút, tránh
gọi lại Graph API liên tục khi người dùng thao tác qua lại.

## Xử lý lỗi & cấu hình

- **Thiếu env** (`META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`): trang hiển thị thông
  báo hướng dẫn cấu hình thay vì crash.
- **Token hết hạn/không hợp lệ, rate limit** (Graph API error code 17 / 80004…):
  API nội bộ trả lỗi có cấu trúc; UI hiển thị banner "không tải được dữ liệu, thử
  lại".
- `.env.example` liệt kê các biến cần thiết. Token **không** commit vào git.

### Biến môi trường

| Biến | Ý nghĩa |
|------|---------|
| `META_ACCESS_TOKEN` | Access token Marketing API (server-only) |
| `META_AD_ACCOUNT_ID` | ID ad account, dạng `act_xxxxxxxx` |
| `META_API_VERSION` | (tùy chọn) phiên bản Graph API, mặc định bản hiện hành |

## Kiểm thử

- **Unit test `lib/meta`:** chuẩn hoá response Graph API & công thức chỉ số
  (CTR/CPC/ROAS, trường hợp chia cho 0, thiếu trường) dùng fixture JSON giả lập.
- **Test route handler `/api/insights`** với Meta client được mock — không gọi
  mạng thật.
- **Test runner:** Vitest.

## Ngoài phạm vi (YAGNI)

- Không quản lý/chỉnh sửa campaign (bật/tắt, đổi ngân sách).
- Không lưu lịch sử vào database.
- Không báo cáo định kỳ / gửi email.
- Không đăng nhập đa người dùng / OAuth — chỉ 1 token cố định.
