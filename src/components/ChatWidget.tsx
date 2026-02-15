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
import { MessageCircle, ChevronDown, X, Send, RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "@/components/chat/ChatMessage";
import type { ChatMessage as ChatMessageType, ChatMessageText } from "@/types/chat";
import { createConversation, createMessage, getMessages } from "@/lib/api/chat";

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
          const chatMessages: ChatMessageType[] = existingMessages.map((msg) => ({
            id: msg.id.toString(),
            type: 'text',
            role: msg.role === 'assistant' ? 'ai' : msg.role,
            content: msg.content,
            timestamp: new Date(msg.createdAt),
          }));
          setMessages(chatMessages);
        } catch (error) {
          console.error('대화 세션 생성 실패:', error);
        }
      }
    }
    
    if (isOpen) {
      initConversation();
    }
  }, [isOpen, conversationId]);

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
    } catch (error) {
      console.error('대화 세션 생성 실패:', error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "방금 전";
    if (minutes < 60) return `${minutes}분 전`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}시간 전`;
    return date.toLocaleDateString("ko-KR");
  };

  /**
   * 질문 응답 로직 (FAQ/자동 응답 등)
   * - Day 3에서 RAG API로 교체 예정
   */
  async function handleQuestionResponse(userMessage: ChatMessageText): Promise<ChatMessageType | null> {
    // 임시 응답 (Day 3에서 RAG API로 교체)
    const content = userMessage.content.toLowerCase();
    
    if (content.includes('안녕') || content.includes('hello')) {
      return {
        id: Date.now().toString(),
        type: "text",
        role: "ai",
        content: "안녕하세요! 무엇을 도와드릴까요?",
        timestamp: new Date(),
      };
    }
    
    if (content.includes('배송') || content.includes('택배')) {
      return {
        id: Date.now().toString(),
        type: "text",
        role: "ai",
        content: "배송조회 기능은 준비 중입니다. 로그인 후 이용 가능합니다.",
        timestamp: new Date(),
      };
    }
    
    // 기본 응답
    return {
      id: Date.now().toString(),
      type: "text",
      role: "ai",
      content: "죄송합니다. 아직 해당 기능이 준비되지 않았습니다. 상담원 연결을 원하시면 '상담원 연결'이라고 말씀해주세요.",
      timestamp: new Date(),
    };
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

    const userContent = inputText.trim();
    setInputText("");
    setIsLoading(true);

    try {
      // 사용자 메시지 저장
      const userMsg = await createMessage(
        conversationId,
        'user',
        userContent
      );

      // UI에 사용자 메시지 표시
      const userMessage: ChatMessageText = {
        id: userMsg.id.toString(),
        type: "text",
        role: "user",
        content: userContent,
        timestamp: new Date(userMsg.createdAt),
      };
      setMessages((prev) => [...prev, userMessage]);

      // AI 응답 생성 (임시로 간단한 응답)
      const reply = await handleQuestionResponse(userMessage);
      
      if (reply) {
        // AI 메시지 저장
        const aiMsg = await createMessage(
          conversationId,
          'assistant',
          reply.content
        );
        
        // UI에 AI 메시지 표시
        const aiMessage: ChatMessageText = {
          id: aiMsg.id.toString(),
          type: "text",
          role: "ai",
          content: reply.content,
          timestamp: new Date(aiMsg.createdAt),
        };
        setMessages((prev) => [...prev, aiMessage]);
      }
    } catch (err) {
      console.error(err);
      const errorReply: ChatMessageText = {
        id: (Date.now() + 1).toString(),
        type: "text",
        role: "ai",
        content: "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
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
            className="absolute bottom-20 right-0 w-[420px] max-w-[calc(100vw-1.5rem)] sm:max-w-[calc(100vw-3rem)] max-h-[85vh] sm:max-h-[80vh] h-[600px] sm:h-[600px] bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col"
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
