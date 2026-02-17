"use client";

/**
 * 손님용 챗봇 페이지
 * - FAQ 답변
 * - 배송조회 (회원 ID 입력 방식)
 * - 상담원 연결
 */

import Link from "next/link";
import ChatWidget from "@/components/ChatWidget";
import { MessageCircle, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ChatPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-background">
      {/* 관리자 대시보드 링크 (상단 우측) */}
      <div className="container mx-auto px-4 pt-4">
        <div className="flex justify-end">
          <Link href="/admin/dashboard">
            <Button variant="outline" size="sm" className="gap-2">
              <LayoutDashboard className="w-4 h-4" />
              관리자 대시보드
            </Button>
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <MessageCircle className="w-8 h-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              고객 지원 챗봇
            </h1>
            <p className="text-muted-foreground text-lg">
              궁금한 사항을 물어보세요. FAQ, 배송조회, 상담원 연결을 도와드립니다.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm text-muted-foreground">
              <span className="px-3 py-1 bg-secondary/50 rounded-full">FAQ 답변</span>
              <span className="px-3 py-1 bg-secondary/50 rounded-full">배송조회</span>
              <span className="px-3 py-1 bg-secondary/50 rounded-full">상담원 연결</span>
            </div>
          </div>
          
          {/* 챗봇 위젯 */}
          <div className="relative">
            <ChatWidget />
          </div>
        </div>
      </div>
    </div>
  );
}
