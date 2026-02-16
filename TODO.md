# 앞으로 해야 할 작업

## 🔴 우선순위 높음 (필수)

### 1. Handoff API 라우트 추가 ✅
- [x] `POST /api/handoff` - 이관 요청 생성
- [x] `GET /api/handoff/pending` - 대기 중인 티켓 목록
- [x] `PATCH /api/handoff/:id` - 티켓 상태 업데이트
- [x] `server/src/routes/handoff.routes.ts` 생성
- [x] `server/src/app.ts`에 라우트 등록
- [x] 프론트엔드 Handoff API 클라이언트 (`src/lib/api/handoff.ts`)

### 2. 프론트엔드 - 리드 관리 페이지 ✅
- [x] `src/app/admin/leads/page.tsx` API 연동
- [x] Handoff 티켓 목록 표시
- [x] 검색/필터 기능 구현
- [x] `conversationId` NULL 허용 처리
- [ ] 티켓 상태 업데이트 기능 (상세 페이지에서)

### 3. 프론트엔드 - 문서 관리 페이지 ✅
- [x] `src/app/admin/documents/page.tsx` 구현
- [x] FAQ/공지사항 목록 표시
- [x] 문서 조회 API 연동
- [x] 문서 추가 기능
- [x] 문서 수정 기능
- [x] 문서 삭제 기능
- [x] 문서 수정 시 자동 재임베딩 (백엔드에서 처리)

### 4. 백엔드 - 문서 관리 API ✅
- [x] `GET /api/documents` - 문서 목록 조회
- [x] `POST /api/documents` - 문서 추가
- [x] `PATCH /api/documents/:id` - 문서 수정
- [x] `DELETE /api/documents/:id` - 문서 삭제
- [x] 문서 수정 시 자동 재임베딩 로직

### 5. Owner API Mock 처리 ✅
- [x] `owner.service.ts` 실제 API 대신 Mock 데이터 반환
- [x] 배송조회 테스트 데이터
- [x] 상품문의 테스트 데이터
- [x] `handleProduct` 함수 구현

---

## 🟡 우선순위 중간 (개선)

### 6. RAG 품질 개선
- [ ] Score 임계값 조정 (현재 0.45)
- [ ] FAQ 문서 추가 (회원가입 등)
- [ ] 임베딩 전략 최적화
- [ ] 검색 결과 품질 모니터링

### 7. 에러 처리 개선
- [ ] 프론트엔드 에러 핸들링
- [ ] 사용자 친화적 에러 메시지
- [ ] 네트워크 오류 처리

### 8. UI/UX 개선
- [ ] 채팅 위젯 로딩 상태 개선
- [ ] 메시지 표시 개선
- [ ] Sources 표시 (RAG 응답 시)
- [ ] 반응형 디자인 검증

### 9. 실시간 페이지
- [ ] `src/app/admin/realtime/page.tsx` 구현
- [ ] WebSocket 또는 Polling 구현
- [ ] 실시간 통계 표시

---

## 🟢 우선순위 낮음 (나중에)

### 10. 인증/인가
- [ ] 로그인 기능
- [ ] JWT 토큰 관리
- [ ] 권한 관리

### 11. 성능 최적화
- [ ] API 응답 시간 최적화
- [ ] 데이터베이스 쿼리 최적화
- [ ] 캐싱 전략

### 12. 테스트
- [ ] 단위 테스트
- [ ] 통합 테스트
- [ ] E2E 테스트

### 13. 배포 준비
- [ ] 환경 변수 관리
- [ ] Docker 설정
- [ ] CI/CD 파이프라인

---

## 🐛 알려진 이슈

### 1. 의도 분기 문제
- "배송 조회"가 RAG 경로로 가는 경우 있음
- `intent.service.ts` 키워드 매칭 개선 필요

### 2. RAG Score 낮음
- 일부 질문의 Score가 0.45~0.5 사이
- FAQ 문서 추가 또는 임베딩 전략 개선 필요

### 3. 메시지 저장 중복
- RAG API가 이미 messages를 저장하는데, 프론트에서도 저장 시도
- 현재는 서버에서 다시 로드하도록 처리했지만, 최적화 필요

### 4. Handoff conversation_id ✅
- `conversation_id`를 NULL 허용으로 변경 완료
- 스키마 및 서비스 로직 수정 완료

---

## 📝 다음 단계 권장 순서

1. **프론트엔드 리드 관리 페이지 API 연동** (Handoff API 완성됨)
2. **백엔드 문서 관리 API 추가**
3. **프론트엔드 문서 관리 페이지 구현**
4. **Owner API Mock 처리** (배송조회 테스트)
5. **RAG 품질 개선** (점진적 개선)

---

## 🎯 MVP 완성 기준

- [x] 기본 인프라 구축
- [x] RAG 시스템 작동
- [x] 프론트-백엔드 연결
- [x] Handoff API 완성
- [x] 리드 관리 페이지 완성 (API 연동 완료)
- [x] 문서 관리 페이지 완성
- [x] Owner API Mock 처리

**현재 진행률: 약 90%** 🚀
