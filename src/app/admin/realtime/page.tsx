"use client";

/**
 * 데이터 실시간 현황 페이지
 * - Polling 방식으로 5초마다 자동 새로고침
 * - 실시간 지표 표시
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, Users, Clock, AlertCircle, TrendingUp, Activity, RefreshCw } from "lucide-react";
import { getDashboardStats, getChannelStats, getInquiryTypeStats, getPendingTickets } from "@/lib/api/dashboard";
import type { DashboardStats, ChannelStats, InquiryTypeStats, PendingTicket } from "@/types/admin";
import { formatTimeKST } from "@/utils/formatTime";
import { cn } from "@/lib/utils";

export default function RealtimePage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [channels, setChannels] = useState<ChannelStats[]>([]);
  const [inquiryTypes, setInquiryTypes] = useState<InquiryTypeStats[]>([]);
  const [pendingTickets, setPendingTickets] = useState<PendingTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      setIsRefreshing(true);
      const [statsData, channelsData, inquiryData, ticketsData] = await Promise.all([
        getDashboardStats(),
        getChannelStats(),
        getInquiryTypeStats(),
        getPendingTickets(),
      ]);
      setStats(statsData);
      setChannels(channelsData);
      setInquiryTypes(inquiryData);
      setPendingTickets(ticketsData);
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      console.error("실시간 데이터 로딩 오류:", err);
      setError(err instanceof Error ? err.message : "데이터를 불러올 수 없습니다");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    
    // 5초마다 자동 새로고침
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (date: Date) => formatTimeKST(date);

  if (loading && !stats) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">데이터 실시간 현황</h1>
          <p className="text-muted-foreground mt-1">실시간 지표를 불러오는 중...</p>
        </div>
        <div className="bento-card text-center py-16">
          <RefreshCw className="h-8 w-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">데이터를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">데이터 실시간 현황</h1>
          <p className="text-muted-foreground mt-1">실시간 지표</p>
        </div>
        <div className="bento-card bg-destructive/10 border-destructive/20">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl lg:text-3xl font-bold text-foreground">데이터 실시간 현황</h1>
            <div className="flex items-center gap-2">
              <div className={cn(
                "w-2 h-2 rounded-full",
                isRefreshing ? "bg-primary animate-pulse" : "bg-green-500"
              )} />
              <span className="text-xs text-muted-foreground">
                {isRefreshing ? "업데이트 중..." : "실시간"}
              </span>
            </div>
          </div>
          <p className="text-muted-foreground mt-1">
            마지막 업데이트: {formatTime(lastUpdated)} (5초마다 자동 새로고침)
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={isRefreshing}
          className={cn(
            "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all",
            "bg-secondary hover:bg-secondary/80 text-foreground",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
          새로고침
        </button>
      </div>

      {/* 실시간 지표 카드 */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bento-card animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">오늘 상담 건수</p>
                <p className="text-2xl font-bold text-foreground">{stats.todayConversations}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <MessageSquare className="h-6 w-6 text-primary" />
              </div>
            </div>
          </div>

          <div className="bento-card animate-fade-in" style={{ animationDelay: "50ms" }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">활성 대화</p>
                <p className="text-2xl font-bold text-foreground">{stats.activeConversations}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
              </div>
            </div>
          </div>

          <div className="bento-card animate-fade-in" style={{ animationDelay: "100ms" }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">대기 중인 티켓</p>
                <p className="text-2xl font-bold text-foreground">{stats.pendingTickets}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-100">
                <AlertCircle className="h-6 w-6 text-amber-700" />
              </div>
            </div>
          </div>

          <div className="bento-card animate-fade-in" style={{ animationDelay: "150ms" }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">오늘 메시지</p>
                <p className="text-2xl font-bold text-foreground">{stats.todayMessages}</p>
              </div>
              <div className="p-3 rounded-xl bg-primary/10">
                <Activity className="h-6 w-6 text-primary" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 성능 지표 */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bento-card animate-fade-in" style={{ animationDelay: "200ms" }}>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">평균 응답 시간</p>
                <p className="text-lg font-semibold text-foreground">
                  {stats.averageResponseTime > 0 ? `${stats.averageResponseTime}분` : "데이터 없음"}
                </p>
              </div>
            </div>
          </div>

          <div className="bento-card animate-fade-in" style={{ animationDelay: "250ms" }}>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">평균 만족도</p>
                <p className="text-lg font-semibold text-foreground">
                  {stats.averageSatisfaction > 0 ? `${stats.averageSatisfaction}/5.0` : "데이터 없음"}
                </p>
              </div>
            </div>
          </div>

          <div className="bento-card animate-fade-in" style={{ animationDelay: "300ms" }}>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">해결률</p>
                <p className="text-lg font-semibold text-foreground">
                  {stats.resolutionRate > 0 ? `${stats.resolutionRate}%` : "데이터 없음"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 채널별 통계 & 문의 유형별 통계 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* 채널별 통계 */}
        <div className="bento-card-lg animate-fade-in" style={{ animationDelay: "350ms" }}>
          <div className="flex items-center gap-2 mb-6">
            <div className="p-2 rounded-lg bg-accent">
              <MessageSquare className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">채널별 통계</h2>
              <p className="text-xs text-muted-foreground">오늘 접수된 채널별 상담 건수</p>
            </div>
          </div>
          {channels.length > 0 ? (
            <div className="space-y-3">
              {channels.map((channel, index) => (
                <div key={channel.channelType} className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span className="text-sm font-medium text-foreground">{channel.channelType}</span>
                  </div>
                  <span className="text-sm font-semibold text-primary">{channel.count}건</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">오늘 채널별 통계 데이터가 없습니다</p>
          )}
        </div>

        {/* 문의 유형별 통계 */}
        <div className="bento-card-lg animate-fade-in" style={{ animationDelay: "400ms" }}>
          <div className="flex items-center gap-2 mb-6">
            <div className="p-2 rounded-lg bg-accent">
              <AlertCircle className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">문의 유형별 통계</h2>
              <p className="text-xs text-muted-foreground">오늘 접수된 문의 유형별 건수</p>
            </div>
          </div>
          {inquiryTypes.length > 0 ? (
            <div className="space-y-3">
              {inquiryTypes.map((inquiry, index) => (
                <div key={inquiry.inquiryType} className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span className="text-sm font-medium text-foreground">{inquiry.inquiryType || "기타"}</span>
                  </div>
                  <span className="text-sm font-semibold text-primary">{inquiry.count}건</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">오늘 문의 유형별 통계 데이터가 없습니다</p>
          )}
        </div>
      </div>

      {/* 대기 중인 이관 티켓 */}
      <div className="bento-card-lg animate-fade-in" style={{ animationDelay: "450ms" }}>
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 rounded-lg bg-amber-100">
            <AlertCircle className="h-5 w-5 text-amber-700" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">대기 중인 이관 티켓</h2>
            <p className="text-xs text-muted-foreground">처리가 필요한 이관 요청</p>
          </div>
        </div>
        {pendingTickets.length > 0 ? (
          <div className="space-y-3">
            {pendingTickets.slice(0, 10).map((ticket) => (
              <Link
                key={ticket.id}
                href={`/admin/leads/${ticket.id}`}
                className="block p-4 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground mb-1">
                      {ticket.contactInfo && ticket.contactInfo !== "미제공" ? ticket.contactInfo : `티켓 #${ticket.id}`}
                    </p>
                    <p className="text-xs text-muted-foreground line-clamp-2">{ticket.inquiry}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                          {formatTimeKST(ticket.createdAt) || "날짜 정보 없음"}
                    </p>
                  </div>
                  {ticket.conversationId && (
                    <span className="text-xs text-muted-foreground ml-4">
                      대화 #{ticket.conversationId}
                    </span>
                  )}
                </div>
              </Link>
            ))}
            {pendingTickets.length > 10 && (
              <p className="text-xs text-muted-foreground text-center mt-2">
                외 {pendingTickets.length - 10}건의 티켓이 더 있습니다
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">대기 중인 이관 티켓이 없습니다</p>
        )}
      </div>
    </div>
  );
}
