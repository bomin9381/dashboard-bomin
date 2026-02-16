"use client";

/**
 * 리드 관리 페이지 - Handoff 티켓 연동
 */

import { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Filter, Users, Loader2 } from "lucide-react";
import { LeadCard } from "@/admin/components/leads/LeadCard";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getPendingHandoffTickets, updateHandoffTicket, type HandoffTicket } from "@/lib/api/handoff";
import type { Lead } from "@/types/admin";

type FilterType = "all" | "pending" | "in_progress";

const filters: { value: FilterType; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "pending", label: "대기 중" },
  { value: "in_progress", label: "상담 중" },
];

/**
 * Handoff 티켓을 Lead 타입으로 변환
 */
function convertTicketToLead(ticket: HandoffTicket): Lead {
  const statusMap: Record<string, string> = {
    pending: "미응답",
    in_progress: "상담중",
    resolved: "구매완료",
  };

  return {
    id: ticket.id.toString(),
    name: ticket.contactInfo && ticket.contactInfo !== "미제공" ? ticket.contactInfo : `고객 ${ticket.id}`,
    model: ticket.inquiry.substring(0, 30) + (ticket.inquiry.length > 30 ? "..." : ""),
    inquiryType: "상담 이관",
    lastResponseTime: new Date(ticket.createdAt).toLocaleString("ko-KR", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: statusMap[ticket.status] || ticket.status,
  };
}

export default function LeadsPage() {
  const searchParams = useSearchParams();
  const initialFilter = (searchParams.get("filter") as FilterType) || "all";
  const [activeFilter, setActiveFilter] = useState<FilterType>(initialFilter);
  const [searchQuery, setSearchQuery] = useState("");
  const [tickets, setTickets] = useState<HandoffTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Handoff 티켓 목록 로드
  useEffect(() => {
    async function fetchTickets() {
      try {
        setLoading(true);
        const data = await getPendingHandoffTickets(1); // storeId = 1
        setTickets(data);
        setError(null);
      } catch (err) {
        console.error("티켓 로딩 오류:", err);
        setError(err instanceof Error ? err.message : "티켓을 불러올 수 없습니다");
      } finally {
        setLoading(false);
      }
    }

    fetchTickets();
    
    // 30초마다 자동 새로고침
    const interval = setInterval(fetchTickets, 30000);
    return () => clearInterval(interval);
  }, []);

  // 티켓 상태 업데이트 핸들러
  const handleStatusUpdate = async (ticketId: number, status: "pending" | "in_progress" | "resolved") => {
    try {
      await updateHandoffTicket(ticketId, { status });
      // 티켓 목록 다시 로드
      const data = await getPendingHandoffTickets(1);
      setTickets(data);
    } catch (err) {
      console.error("티켓 상태 업데이트 오류:", err);
      alert("티켓 상태 업데이트에 실패했습니다.");
    }
  };

  const leads = useMemo(() => {
    return tickets.map(convertTicketToLead);
  }, [tickets]);

  const filteredLeads = useMemo(() => {
    let result = leads;

    if (activeFilter === "pending") {
      result = result.filter((lead) => lead.status === "미응답");
    } else if (activeFilter === "in_progress") {
      result = result.filter((lead) => lead.status === "상담중");
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (lead) =>
          lead.name.toLowerCase().includes(query) ||
          lead.model?.toLowerCase().includes(query) ||
          lead.inquiryType?.toLowerCase().includes(query)
      );
    }

    return result;
  }, [leads, activeFilter, searchQuery]);

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">리드 관리</h1>
        <p className="text-muted-foreground mt-1">이관 티켓 목록을 관리하세요</p>
      </div>

      {/* Search & Filters */}
      <div className="bento-card mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="문의 내용으로 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 rounded-xl bg-secondary/50 border-border"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            {filters.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setActiveFilter(filter.value)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium transition-all",
                  activeFilter === filter.value ? "bg-primary text-primary-foreground shadow-bento" : "bg-secondary text-muted-foreground hover:bg-secondary/80",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center gap-2 mb-4 text-muted-foreground">
        <Users className="h-4 w-4" />
        <span className="text-sm">
          {loading ? "로딩 중..." : `${filteredLeads.length}건의 이관 티켓`}
        </span>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bento-card bg-destructive/10 border-destructive/20 mb-4">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      )}

      {/* Lead Cards */}
      <div className="space-y-4">
        {loading ? (
          <div className="bento-card text-center py-12">
            <Loader2 className="h-8 w-8 text-primary animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">티켓을 불러오는 중...</p>
          </div>
        ) : filteredLeads.length > 0 ? (
          filteredLeads.map((lead) => <LeadCard key={lead.id} lead={lead} />)
        ) : (
          <div className="bento-card text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-4">
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium text-foreground">검색 결과가 없습니다</h3>
            <p className="text-muted-foreground mt-1">다른 검색어나 필터를 사용해보세요</p>
          </div>
        )}
      </div>
    </div>
  );
}
