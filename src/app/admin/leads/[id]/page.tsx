"use client";

/**
 * 리드 상세 페이지 - Handoff 티켓 연동
 */

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Smartphone, Calendar, Clock, MessageSquare, Loader2 } from "lucide-react";
import { ConversationTimeline, type Message } from "@/admin/components/leads/ConversationTimeline";
import { StatusDropdown } from "@/admin/components/leads/StatusDropdown";
import { toast } from "sonner";
import { getHandoffTicket, updateHandoffTicket, type HandoffTicket } from "@/lib/api/handoff";
import { getMessages, type Message as ChatMessage } from "@/lib/api/chat";
import { formatTimeKST } from "@/utils/formatTime";

type LeadStatus = "미응답" | "상담중" | "방문예약" | "구매완료" | "이탈";

// 티켓 상태를 LeadStatus로 변환
function mapTicketStatusToLeadStatus(ticketStatus: string): LeadStatus {
  const statusMap: Record<string, LeadStatus> = {
    pending: "미응답",
    in_progress: "상담중",
    resolved: "구매완료",
  };
  return statusMap[ticketStatus] || "미응답";
}

// LeadStatus를 티켓 상태로 변환
function mapLeadStatusToTicketStatus(leadStatus: LeadStatus): "pending" | "in_progress" | "resolved" {
  const statusMap: Record<LeadStatus, "pending" | "in_progress" | "resolved"> = {
    미응답: "pending",
    상담중: "in_progress",
    방문예약: "in_progress", // 방문예약도 상담중으로 처리
    구매완료: "resolved",
    이탈: "resolved", // 이탈도 해결된 것으로 처리
  };
  return statusMap[leadStatus] || "pending";
}

// ChatMessage를 ConversationTimeline Message로 변환
function convertChatMessageToTimelineMessage(msg: ChatMessage): Message {
  return {
    id: msg.id.toString(),
    role: msg.role === "user" ? "user" : "bot",
    content: msg.content,
    timestamp: formatTimeKST(msg.createdAt) || "날짜 정보 없음",
  };
}

export default function LeadDetailPage() {
  const params = useParams<{ id: string }>();
  const ticketId = params?.id ? parseInt(params.id, 10) : null;
  const [ticket, setTicket] = useState<HandoffTicket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  // 티켓 정보 및 대화 기록 로드
  useEffect(() => {
    async function fetchData() {
      if (!ticketId) {
        setError("유효하지 않은 티켓 ID입니다.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const ticketData = await getHandoffTicket(ticketId);
        setTicket(ticketData);

        // conversationId가 있으면 대화 기록 로드
        if (ticketData.conversationId) {
          try {
            const chatMessages = await getMessages(ticketData.conversationId);
            const timelineMessages = chatMessages.map(convertChatMessageToTimelineMessage);
            setMessages(timelineMessages);
          } catch (err) {
            console.error("대화 기록 로드 실패:", err);
            // 대화 기록 로드 실패는 치명적이지 않음
          }
        }
        setError(null);
      } catch (err) {
        console.error("티켓 로딩 오류:", err);
        setError(err instanceof Error ? err.message : "티켓을 불러올 수 없습니다");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [ticketId]);

  const handleStatusChange = async (newStatus: LeadStatus) => {
    if (!ticket) return;

    try {
      setUpdating(true);
      const ticketStatus = mapLeadStatusToTicketStatus(newStatus);
      const updatedTicket = await updateHandoffTicket(ticket.id, { status: ticketStatus });
      setTicket(updatedTicket);
      toast.success(`상태가 "${newStatus}"(으)로 변경되었습니다.`);
    } catch (err) {
      console.error("상태 업데이트 오류:", err);
      toast.error("상태 업데이트에 실패했습니다.");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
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
          <Loader2 className="h-8 w-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">티켓 정보를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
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
          <p className="text-muted-foreground">{error || "티켓을 찾을 수 없습니다."}</p>
        </div>
      </div>
    );
  }

  const currentStatus = mapTicketStatusToLeadStatus(ticket.status);
  const contactName = ticket.contactInfo && ticket.contactInfo !== "미제공" 
    ? ticket.contactInfo 
    : `고객 ${ticket.id}`;
  
  // 날짜 포맷팅 (KST 변환 포함)
  const createdAt = ticket.createdAt 
    ? formatTimeKST(ticket.createdAt) 
    : "날짜 정보 없음";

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
              <span className="text-2xl font-bold text-primary">{contactName.charAt(0)}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{contactName}</h1>
              <p className="text-muted-foreground mt-1">
                {ticket.contactInfo && ticket.contactInfo !== "미제공" ? ticket.contactInfo : "연락처 미제공"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">티켓 ID: {ticket.id}</p>
            </div>
          </div>

          <StatusDropdown 
            currentStatus={currentStatus} 
            onStatusChange={handleStatusChange}
            disabled={updating}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <MessageSquare className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">문의 내용</p>
              <p className="text-sm font-medium text-foreground line-clamp-2">
                {ticket.inquiry.length > 20 ? `${ticket.inquiry.substring(0, 20)}...` : ticket.inquiry}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <MessageSquare className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">문의 유형</p>
              <p className="text-sm font-medium text-foreground">상담 이관</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">최초 문의</p>
              <p className="text-sm font-medium text-foreground">{createdAt}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-accent">
              <Clock className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">대화 세션</p>
              <p className="text-sm font-medium text-foreground">
                {ticket.conversationId ? `#${ticket.conversationId}` : "없음"}
              </p>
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
            <p className="text-xs text-muted-foreground">
              {ticket.conversationId ? `대화 세션 #${ticket.conversationId}` : "대화 내역 없음"}
            </p>
          </div>
        </div>

        {messages.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {ticket.conversationId 
                ? "대화 내역이 없습니다" 
                : "이 티켓은 대화 세션이 연결되지 않았습니다. 고객이 직접 이관 요청을 한 경우입니다."}
            </p>
            {!ticket.conversationId && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-xs font-medium text-amber-800 mb-2">💡 참고</p>
                <p className="text-xs text-amber-700">
                  대화 세션이 없어도 문의 내용은 아래 "문의 내용" 섹션에서 확인할 수 있습니다.
                </p>
              </div>
            )}
          </div>
        ) : (
          <ConversationTimeline messages={messages} />
        )}
      </div>

      {/* 문의 내용 전체 보기 */}
      <div className="bento-card-lg animate-fade-in" style={{ animationDelay: "200ms" }}>
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-accent">
            <MessageSquare className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">문의 내용</h2>
            <p className="text-xs text-muted-foreground">고객이 문의한 내용</p>
          </div>
        </div>
        <div className="p-4 bg-secondary/50 rounded-xl">
          <p className="text-sm leading-relaxed whitespace-pre-line">{ticket.inquiry}</p>
        </div>
      </div>
    </div>
  );
}
