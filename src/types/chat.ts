/**
 * 채팅 위젯 공통 타입 정의
 * - 팀원: 메시지 종류 확장 시 ChatMessageType, ChatMessage payload 타입을 여기서 정의하세요.
 */

/** 메시지 발신자 구분 */
export type MessageRole = "user" | "ai" | "system";

/** 메시지 UI 타입 (텍스트, 카드, 폼 등 확장 가능) */
export type ChatMessageType = "text" | "card" | "form";

/** 공통 메시지 필드 */
export interface ChatMessageBase {
  id: string;
  role: MessageRole;
  timestamp: Date | string; // Date 또는 ISO 문자열 허용 (ISO 문자열 권장)
}

/** 텍스트 메시지 */
export interface ChatMessageText extends ChatMessageBase {
  type: "text";
  content: string;
  metadata?: {
    sources?: Array<{
      documentId: string | number;
      score?: number;
      title?: string;
    }>;
    shouldHandoff?: boolean;
    [key: string]: any;
  };
}

/** 카드형 메시지 (예: 상품, 배송 정보 등) */
export interface ChatMessageCard extends ChatMessageBase {
  type: "card";
  title: string;
  description?: string;
  payload?: Record<string, unknown>;
}

/** 폼형 메시지 (예: 문의 폼, 예약 입력 등) */
export interface ChatMessageForm extends ChatMessageBase {
  type: "form";
  fields: { name: string; label: string; required?: boolean }[];
  submitLabel?: string;
  payload?: Record<string, unknown>;
}

/** 통합 메시지 타입 */
export type ChatMessage =
  | ChatMessageText
  | ChatMessageCard
  | ChatMessageForm;

/** 사용자 정보 (채팅 세션 등에서 사용) */
export interface ChatUser {
  id: string;
  name?: string;
  email?: string;
}
