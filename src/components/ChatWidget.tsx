"use client";

/**
 * 채팅 위젯 - 클린 베이스
 * - 역할: 플로팅 채팅창 UI, 메시지 목록 표시, 사용자 입력 → 배열에 추가 후 기능별 엔트리 호출
 * - 팀원 수정 포인트:
 *   1. handleQuestionResponse: 질문 응답 로직
 *   2. connectToAgent: 상담원 연결 로직
 *   3. trackShipping: 배송조회 로직
 *   위 함수들은 아래 TODO 스켈레톤에 구현하세요.
 */

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, ChevronDown, X, Send, RefreshCw, Loader2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/components/chat/ChatMessage";
import type { ChatMessage as ChatMessageType, ChatMessageText, MessageRole } from "@/types/chat";
import { createConversation, createMessage, getMessages, queryChat } from "@/lib/api/chat";
import { ApiError, NetworkError } from "@/lib/api";
import { toast } from "sonner";
import { formatTimeKST } from "@/utils/formatTime";

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 대화 세션 초기화
  useEffect(() => {
    async function initConversation() {
      if (!conversationId) {
        try {
          const conv = await createConversation(1); // storeId = 1
          setConversationId(conv.id);
          
          // 기존 메시지 로드
          const existingMessages = await getMessages(conv.id);
          
          // 디버깅: createdAt 값 확인 (개발 환경에서만)
          if (process.env.NODE_ENV === 'development' && existingMessages.length > 0) {
            const first = existingMessages[0];
            console.log('[Time Debug] 초기 로드 createdAt 원본값:', first.createdAt);
            console.log('[Time Debug] 초기 로드 createdAt 타입:', typeof first.createdAt);
            console.log('[Time Debug] 초기 로드 formatTimeKST 결과:', formatTimeKST(first.createdAt));
          }
          
          const chatMessages: ChatMessageType[] = existingMessages.map((msg) => {
            // 서버에서 ISO 형식으로 받았으므로 문자열 그대로 사용
            // formatTimeKST 함수에서 직접 파싱하도록 함
            let timestamp: string;
            if (typeof msg.createdAt === 'string') {
              timestamp = msg.createdAt;
            } else if (msg.createdAt && typeof msg.createdAt === 'object' && 'toISOString' in msg.createdAt) {
              timestamp = (msg.createdAt as Date).toISOString();
            } else {
              timestamp = new Date().toISOString();
            }
            
            return {
              id: msg.id.toString(),
              type: 'text',
              role: msg.role === 'assistant' ? 'ai' : msg.role,
              content: msg.content,
              timestamp,
            };
          });
          setMessages(chatMessages);
        } catch (error) {
          console.error('대화 세션 생성 실패:', error);
          if (error instanceof NetworkError) {
            toast.error("네트워크 연결을 확인해주세요.");
          } else if (error instanceof ApiError) {
            toast.error(error.getUserMessage());
          } else {
            toast.error("대화 세션을 시작할 수 없습니다. 잠시 후 다시 시도해주세요.");
          }
        }
      }
    }
    
    // ✅ 수정 3: /chat 페이지에서는 항상 열려있으므로 즉시 초기화
    // isOpen 체크 제거 (페이지 로드 시 즉시 conversation 생성)
    initConversation();
  }, [conversationId]);

  const toggleChat = () => {
    setIsOpen(!isOpen);
    if (!isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  };

  const handleRefresh = async () => {
    setMessages([]);
    setConversationId(null);
    
    // 새 대화 세션 생성
    try {
      const conv = await createConversation(1);
      setConversationId(conv.id);
      toast.success("새 대화가 시작되었습니다.");
    } catch (error) {
      console.error('대화 세션 생성 실패:', error);
      if (error instanceof NetworkError) {
        toast.error("네트워크 연결을 확인해주세요.");
      } else if (error instanceof ApiError) {
        toast.error(error.getUserMessage());
      } else {
        toast.error("대화 세션을 시작할 수 없습니다.");
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // ✅ 시간 표시: KST 유틸로 통일
  // Date 또는 문자열 모두 처리
  const formatTime = (date: Date | string) => formatTimeKST(date);

  /**
   * 질문 응답 로직 (RAG API 사용)
   */
  async function handleQuestionResponse(userMessage: ChatMessageText): Promise<ChatMessageType | null> {
    if (!conversationId) return null;
    
    try {
      // RAG API 호출
      const response = await queryChat(
        userMessage.content,
        conversationId,
        undefined, // userId (선택)
        1 // storeId
      );
      
      // RAG 응답인 경우 (answer + sources) 또는 일반 응답인 경우 (message + metadata)
      const content = response.answer || response.message || "";
      const sources = response.sources || response.metadata?.sources;
      
      return {
        id: Date.now().toString(),
        type: "text",
        role: "ai",
        content,
        timestamp: new Date().toISOString(), // ISO 문자열로 명시 (UTC)
        metadata: {
          sources,
          shouldHandoff: response.metadata?.shouldHandoff,
        },
      } as ChatMessageText;
    } catch (error) {
      console.error('RAG API 호출 실패:', error);
      
      // 사용자에게 에러 메시지 표시
      if (error instanceof NetworkError) {
        toast.error("네트워크 연결을 확인해주세요.");
      } else if (error instanceof ApiError) {
        toast.error(error.getUserMessage());
      } else {
        toast.error("응답을 생성하는 중 오류가 발생했습니다.");
      }
      
      return {
        id: Date.now().toString(),
        type: "text",
        role: "ai",
        content: error instanceof NetworkError 
          ? "네트워크 연결을 확인해주세요. 인터넷 연결 상태를 확인하신 후 다시 시도해주세요."
          : error instanceof ApiError
          ? error.getUserMessage()
          : "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
        timestamp: new Date().toISOString(), // ISO 문자열로 명시 (UTC)
      };
    }
  }

  /**
   * 상담원 연결 로직
   * - 상담원 연결 요청 시 호출. 연결 상태/메시지를 반환하도록 구현하세요.
   */
  async function connectToAgent(): Promise<ChatMessageType | null> {
    // TODO: 상담원 연결 API 및 안내 메시지
    return null;
  }

  /**
   * 배송조회 로직
   * - 운송장번호 등으로 조회 후 결과 메시지를 반환하도록 구현하세요.
   */
  async function trackShipping(trackingInput: string): Promise<ChatMessageType | null> {
    // TODO: 배송 조회 API 연동 및 카드/텍스트 메시지 반환
    return null;
  }
  // ——— TODO 끝 ———

  const handleSend = async () => {
    if (!inputText.trim() || isLoading || !conversationId) return;

    // 입력 검증: 최대 길이 제한
    const userContent = inputText.trim();
    if (userContent.length > 5000) {
      toast.error('메시지는 5000자 이하여야 합니다.');
      return;
    }
    setInputText("");
    setIsLoading(true);

    try {
      // UI에 사용자 메시지 표시 (임시, 나중에 서버에서 저장된 메시지로 교체)
      const userMessage: ChatMessageText = {
        id: `temp-${Date.now()}`,
        type: "text",
        role: "user",
        content: userContent,
        timestamp: new Date().toISOString(), // ISO 문자열로 명시 (UTC)
      };
      setMessages((prev) => [...prev, userMessage]);

      // AI 응답 생성 (RAG API 사용)
      // ⚠️ RAG API는 이미 messages를 저장하므로, 서버에서 저장된 메시지 로드
      const reply = await handleQuestionResponse(userMessage);
      
      // 서버에서 최신 메시지 로드 (RAG API가 저장한 실제 메시지)
      // 이렇게 하면 임시 메시지와 실제 메시지의 중복을 방지
      try {
        const updatedMessages = await getMessages(conversationId);
        
        // 디버깅: createdAt 값 확인 (개발 환경에서만)
        if (process.env.NODE_ENV === 'development' && updatedMessages.length > 0) {
          const first = updatedMessages[0];
          console.log('[Time Debug] createdAt 원본값:', first.createdAt);
          console.log('[Time Debug] createdAt 타입:', typeof first.createdAt);
          console.log('[Time Debug] formatTimeKST 결과:', formatTimeKST(first.createdAt));
          console.log('[Time Debug] 전체 메시지:', first);
        }
        
        const chatMessages: ChatMessageType[] = updatedMessages.map((msg): ChatMessageType => {
          // 서버에서 ISO 형식으로 받았으므로 문자열 그대로 사용
          let timestamp: string;
          if (typeof msg.createdAt === 'string') {
            timestamp = msg.createdAt;
          } else if (msg.createdAt && typeof msg.createdAt === 'object' && 'toISOString' in msg.createdAt) {
            timestamp = (msg.createdAt as Date).toISOString();
          } else {
            timestamp = new Date().toISOString();
          }
          
          const baseMsg: ChatMessageText = {
            id: msg.id.toString(),
            type: 'text',
            role: (msg.role === 'assistant' ? 'ai' : msg.role) as MessageRole,
            content: msg.content,
            timestamp,
          };
          
          // RAG 응답인 경우 sources 메타데이터 포함
          if (reply && 'metadata' in reply && reply.metadata) {
            baseMsg.metadata = reply.metadata;
          }
          
          return baseMsg;
        });
        setMessages(chatMessages);
      } catch (error) {
        console.error('메시지 로드 실패:', error);
        // 메시지 로드 실패 시 임시로 reply 표시
        if (reply) {
          setMessages((prev) => [...prev, reply]);
        }
      }
    } catch (err) {
      console.error(err);
      
      // 사용자에게 에러 메시지 표시
      if (err instanceof NetworkError) {
        toast.error("네트워크 연결을 확인해주세요.");
      } else if (err instanceof ApiError) {
        toast.error(err.getUserMessage());
      } else {
        toast.error("메시지를 전송하는 중 오류가 발생했습니다.");
      }
      
      const errorReply: ChatMessageText = {
        id: (Date.now() + 1).toString(),
        type: "text",
        role: "ai",
        content: err instanceof NetworkError
          ? "네트워크 연결을 확인해주세요. 인터넷 연결 상태를 확인하신 후 다시 시도해주세요."
          : err instanceof ApiError
          ? err.getUserMessage()
          : "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorReply]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className="absolute bottom-20 right-0 w-[420px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-3rem)] md:w-[420px] max-h-[85vh] sm:max-h-[80vh] h-[600px] sm:h-[600px] bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col"
          >
            <div className="bg-primary px-6 py-4 flex items-center justify-between flex-shrink-0">
              <h3 className="text-white font-semibold text-base">채팅</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRefresh}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  title="새로고침"
                >
                  <RefreshCw className="w-4 h-4 text-white" />
                </button>
                <button
                  onClick={toggleChat}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                  title="닫기"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>

            <div className="flex-1 p-6 bg-gray-50 overflow-y-auto chat-scrollbar">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} formatTime={formatTime} />
              ))}
              {isLoading && (
                <div className="flex gap-3 mb-4 justify-start">
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <MessageCircle className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex flex-col items-start max-w-[75%]">
                    <div className="bg-white text-gray-800 rounded-2xl rounded-tl-sm px-4 py-3 border border-gray-100 shadow-sm">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 text-primary animate-spin" />
                        <p className="text-sm text-gray-600">응답 대기 중...</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 bg-white border-t border-gray-100 flex-shrink-0">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="메시지를 입력하세요..."
                  disabled={isLoading}
                  className="flex-1 px-4 py-2.5 bg-gray-100 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <Button
                  onClick={handleSend}
                  disabled={!inputText.trim() || isLoading}
                  size="icon"
                  className="w-10 h-10 rounded-full bg-primary hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        onClick={toggleChat}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary hover:bg-emerald-600 flex items-center justify-center transition-all duration-300 shadow-lg hover:shadow-xl"
        style={{ boxShadow: "0 4px 20px rgba(0, 97, 85, 0.4)" }}
        aria-label={isOpen ? "채팅창 닫기" : "채팅창 열기"}
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </motion.div>
          ) : (
            <motion.div key="chat" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.2 }}>
              <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
};

export default ChatWidget;
