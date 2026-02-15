"use client";

/**
 * 리드 상세 페이지 - 클린 베이스
 * - 팀원: id로 리드/대화 목록을 API에서 가져와 연결하세요. 현재는 빈 상태입니다.
 */

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Smartphone, Calendar, Clock, MessageSquare } from "lucide-react";
import { ConversationTimeline, type Message } from "@/admin/components/leads/ConversationTimeline";
import { StatusDropdown } from "@/admin/components/leads/StatusDropdown";
import { toast } from "sonner";

type LeadStatus = "미응답" | "상담중" | "방문예약" | "구매완료" | "이탈";

const mockLeadData: {
  id: string;
  name: string;
  phone: string;
  model: string;
  inquiryType: string;
  createdAt: string;
  lastResponseTime: string;
  status: LeadStatus;
} | null = null;

const mockMessages: Message[] = [];

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const [status, setStatus] = useState<LeadStatus>("미응답");

  const handleStatusChange = (newStatus: LeadStatus) => {
    setStatus(newStatus);
    toast.success(`상태가 \"${newStatus}\"(으)로 변경되었습니다.`);
  };

  if (!mockLeadData) {
    return (
      <div className="max-w-7xl mx-auto">
        <Link
          href="/admin/leads"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm font-medium">리드 목록으로</span>
        </Link>
        <div className="bento-card text-center py-12">
          <p className="text-muted-foreground">리드 정보를 불러오세요 (id: {id})</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <Link
        href="/admin/leads"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="text-sm font-medium">리드 목록으로</span>
      </Link>

      <div className="bento-card-lg mb-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-2xl font-bold text-primary">{mockLeadData.name.charAt(0)}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{mockLeadData.name}</h1>
              <p className="text-muted-foreground mt-1">{mockLeadData.phone}</p>
              <p className="text-xs text-muted-foreground mt-1">Lead ID: {id}</p>
            </div>
          </div>

          <StatusDropdown currentStatus={status} onStatusChange={handleStatusChange} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <Smartphone className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">관심 기종</p>
              <p className="text-sm font-medium text-foreground">{mockLeadData.model}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <MessageSquare className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">문의 유형</p>
              <p className="text-sm font-medium text-foreground">{mockLeadData.inquiryType}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">최초 문의</p>
              <p className="text-sm font-medium text-foreground">{mockLeadData.createdAt}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <Clock className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">마지막 응답</p>
              <p className="text-sm font-medium text-foreground">{mockLeadData.lastResponseTime}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bento-card-lg animate-fade-in" style={{ animationDelay: "100ms" }}>
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 rounded-lg bg-accent">
            <MessageSquare className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">대화 기록</h2>
            <p className="text-xs text-muted-foreground">대화 내역</p>
          </div>
        </div>

        {mockMessages.length === 0 ? (
          <p className="text-sm text-muted-foreground">대화 내역이 없습니다</p>
        ) : (
          <ConversationTimeline messages={mockMessages} />
        )}
      </div>
    </div>
  );
}
