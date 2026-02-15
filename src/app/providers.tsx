"use client";

/**
 * 전역 프로바이더 - 토스트, 채팅 위젯
 * - 팀원: 전역 상태(테마, 로그인 등)가 필요하면 여기에 Provider를 추가하세요.
 */

import { Toaster } from "sonner";
import ChatWidget from "@/components/ChatWidget";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ChatWidget />
      <Toaster richColors />
    </>
  );
}

