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
