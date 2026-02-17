"use client";

/**
 * 채팅 메시지 UI 컴포넌트 (타입별 분기)
 * - 팀원: 메시지 타입(text/card/form)에 따라 렌더링을 확장하세요.
 * - types/chat.ts의 ChatMessage 타입과 연동됩니다.
 */

import { MessageCircle, FileText } from "lucide-react";
import type { ChatMessage as ChatMessageType, ChatMessageText } from "@/types/chat";
import { cn } from "@/lib/utils";

export interface ChatMessageProps {
  message: ChatMessageType;
  formatTime: (date: Date | string) => string;
  className?: string;
}

/** 텍스트 메시지 렌더 */
function MessageText({ message, formatTime }: ChatMessageProps) {
  const isUser = message.role === "user";
  const textContent = message.type === "text" ? message.content : "";
  const sources = message.type === "text" ? (message as ChatMessageText).metadata?.sources : undefined;
  
  return (
    <div
      className={cn(
        "flex gap-3 mb-4",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      {!isUser && (
        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
          <MessageCircle className="w-4 h-4 text-white" />
        </div>
      )}
      <div
        className={cn(
          "flex flex-col max-w-[75%]",
          isUser ? "items-end" : "items-start",
        )}
      >
        <div
          className={cn(
            "px-4 py-3 rounded-2xl",
            isUser
              ? "bg-primary text-white rounded-tr-sm"
              : "bg-white text-gray-800 rounded-tl-sm border border-gray-100 shadow-sm",
          )}
        >
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{textContent}</p>
          
          {/* Sources 표시 제거 - 손님용 챗봇에서는 기술적인 정보 숨김 */}
        </div>
        <span className="text-xs text-gray-400 mt-1.5">{formatTime(message.timestamp)}</span>
      </div>
      {isUser && (
        <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
          <span className="text-gray-600 text-xs font-semibold">U</span>
        </div>
      )}
    </div>
  );
}

/** 카드 메시지 렌더 (스캐폴딩) */
function MessageCard({ message, formatTime }: ChatMessageProps) {
  if (message.type !== "card") return null;
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-3 mb-4", isUser ? "justify-end" : "justify-start")}>
      {!isUser && (
        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
          <MessageCircle className="w-4 h-4 text-white" />
        </div>
      )}
      <div className="flex flex-col items-start max-w-[75%]">
        <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white border border-gray-100 shadow-sm">
          <p className="font-medium text-foreground">{message.title}</p>
          {message.description && (
            <p className="text-sm text-muted-foreground mt-1">{message.description}</p>
          )}
          {/* TODO: 팀원 - payload 기반 카드 UI 확장 (버튼, 링크 등) */}
        </div>
        <span className="text-xs text-gray-400 mt-1.5">{formatTime(message.timestamp)}</span>
      </div>
    </div>
  );
}

/** 폼 메시지 렌더 (스캐폴딩) */
function MessageForm({ message, formatTime }: ChatMessageProps) {
  if (message.type !== "form") return null;
  return (
    <div className="flex gap-3 mb-4 justify-start">
      <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
        <MessageCircle className="w-4 h-4 text-white" />
      </div>
      <div className="flex flex-col items-start max-w-[75%]">
        <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white border border-gray-100 shadow-sm">
          {/* TODO: 팀원 - fields 기반 폼 UI 렌더링 및 제출 핸들러 연결 */}
          <p className="text-sm text-muted-foreground">폼 (구현 예정)</p>
        </div>
        <span className="text-xs text-gray-400 mt-1.5">{formatTime(message.timestamp)}</span>
      </div>
    </div>
  );
}

export function ChatMessage(props: ChatMessageProps) {
  const { message } = props;
  switch (message.type) {
    case "text":
      return <MessageText {...props} />;
    case "card":
      return <MessageCard {...props} />;
    case "form":
      return <MessageForm {...props} />;
    default: {
      const fallback: ChatMessageType = {
        id: message.id,
        role: message.role,
        type: "text",
        content: "",
        timestamp: message.timestamp,
      };
      return <MessageText {...props} message={fallback} />;
    }
  }
}
