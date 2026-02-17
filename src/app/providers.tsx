"use client";

/**
 * 전역 프로바이더 - 토스트, 채팅 위젯
 * - 관리자 페이지(/admin/*)에서는 챗봇 위젯 숨김
 * - 손님용 챗봇 페이지(/chat)에서는 챗봇 위젯 표시
 */

import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import ChatWidget from "@/components/ChatWidget";

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  
  // 관리자 페이지에서는 챗봇 위젯 숨김
  const isAdminPage = pathname?.startsWith("/admin");
  // 챗봇 페이지에서는 챗봇 위젯 숨김 (페이지 자체에 포함되어 있음)
  const isChatPage = pathname === "/chat";
  
  const showChatWidget = !isAdminPage && !isChatPage;
  
  return (
    <>
      {children}
      {showChatWidget && <ChatWidget />}
      <Toaster richColors />
    </>
  );
}

