"use client";

/**
 * 대시보드 페이지
 * - 백엔드 API와 연동하여 실제 데이터 표시
 */

import { useEffect, useState } from "react";
import { MessageSquare, AlertCircle, TrendingUp } from "lucide-react";
import { SummaryCard } from "@/admin/components/dashboard/SummaryCard";
import { InquiryChart } from "@/admin/components/dashboard/InquiryChart";
import { PopularModels } from "@/admin/components/dashboard/PopularModels";
import { UnansweredAlerts } from "@/admin/components/dashboard/UnansweredAlerts";
import { getDashboardStats, getInquiryTypeStats } from "@/lib/api/dashboard";
import type { DashboardStats, InquiryTypeStats } from "@/types/admin";

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [inquiryTypes, setInquiryTypes] = useState<InquiryTypeStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const [statsData, inquiryData] = await Promise.all([
          getDashboardStats(),
          getInquiryTypeStats(),
        ]);
        setStats(statsData);
        setInquiryTypes(inquiryData);
        setError(null);
      } catch (err) {
        console.error("대시보드 데이터 로딩 오류:", err);
        setError(err instanceof Error ? err.message : "데이터를 불러올 수 없습니다");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
    
    // 30초마다 자동 새로고침
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !stats) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">대시보드</h1>
          <p className="text-muted-foreground mt-1">데이터를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">대시보드</h1>
          <p className="text-destructive mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">대시보드</h1>
        <p className="text-muted-foreground mt-1">현황을 한눈에 확인하세요</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-4">
          <SummaryCard
            title="오늘의 새 문의"
            value={stats?.todayConversations ?? 0}
            subtitle={`총 ${stats?.todayMessages ?? 0}개 메시지`}
            icon={MessageSquare}
            variant="highlight"
            href="/admin/realtime"
          />
        </div>
        <div className="lg:col-span-4">
          <SummaryCard
            title="미응답 알람"
            value={stats?.pendingTickets ?? 0}
            subtitle={`활성 대화 ${stats?.activeConversations ?? 0}개`}
            icon={AlertCircle}
            href="/admin/leads?filter=pending"
          />
        </div>
        <div className="lg:col-span-4">
          <SummaryCard
            title="상담 성공률"
            value={`${stats?.resolutionRate.toFixed(1) ?? 0}%`}
            subtitle={`평균 만족도 ${stats?.averageSatisfaction.toFixed(1) ?? 0}점`}
            icon={TrendingUp}
            href="/admin/realtime"
          />
        </div>

        <div className="lg:col-span-8">
          <InquiryChart data={inquiryTypes} />
        </div>

        <div className="lg:col-span-4">
          <PopularModels />
        </div>

        <div className="lg:col-span-12">
          <UnansweredAlerts pendingTickets={stats?.pendingTickets ?? 0} />
        </div>
      </div>
    </div>
  );
}
