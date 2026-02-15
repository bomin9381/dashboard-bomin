"use client";

/**
 * 미응답 알림 영역
 */

import Link from "next/link";
import { Bell, ArrowRight } from "lucide-react";

interface UnansweredAlertsProps {
  pendingTickets: number;
}

export function UnansweredAlerts({ pendingTickets }: UnansweredAlertsProps) {
  return (
    <div className="floating-alert animate-fade-in">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-primary/10 animate-pulse-soft">
            <Bell className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">이관 대기 알림</h3>
            <p className="text-xs text-muted-foreground">{pendingTickets}건 대기 중</p>
          </div>
        </div>
        <Link
          href="/admin/leads?filter=pending"
          className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
        >
          전체보기 <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {pendingTickets === 0 ? (
        <p className="text-sm text-muted-foreground">대기 중인 항목이 없습니다</p>
      ) : (
        <p className="text-sm text-foreground">
          {pendingTickets}개의 이관 요청이 대기 중입니다. 상담원이 확인할 수 있도록 알려주세요.
        </p>
      )}
    </div>
  );
}
