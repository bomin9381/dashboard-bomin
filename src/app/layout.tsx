/**
 * 루트 레이아웃 - 전역 스타일·프로바이더
 * - 팀원: 전역 폰트/테마 변경 시 여기 또는 globals.css를 수정하세요. 채팅 위젯은 Providers에 포함되어 있습니다.
 */

import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Admin Prototype",
  description: "Admin dashboard prototype - 클린 베이스",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

