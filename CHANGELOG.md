# 변경 이력

## [최신] - 2026-02-17

### 수정 사항
- **시간 표시 (KST)**: UTC로 표시되던 시간을 한국 시간(KST, UTC+9)으로 수정
  - 서버에서 ISO 형식 타임스탬프를 UTC 타임존으로 반환
  - 프론트엔드에서 UTC를 KST로 올바르게 변환하여 표시
  - PostgreSQL 타임스탬프 형식 파싱 문제 해결
  - 임시 메시지도 ISO 문자열로 일관성 유지

- **문의 유형 저장**: 데이터베이스에 `inquiry_type`이 저장되지 않던 문제 수정
  - 모든 의도 유형에 대해 `updateConversationInquiryType` 함수 호출 추가
  - conversationId 타입 변환 문제 수정 (문자열 → 숫자)
  - 디버깅을 위한 상세 로깅 추가

- **서버 타임존**: 서버 타임존을 UTC로 고정
  - 서버 시작 시 `process.env.TZ = 'UTC'` 설정
  - PostgreSQL 연결 풀에서 타임존을 UTC로 설정
  - 메시지 생성 시 `NOW() AT TIME ZONE 'UTC'` 사용

### 추가 사항
- **입력 검증 강화**: 입력 검증 기능 추가
  - 메시지 길이 제한 (5000자)
  - XSS 방지 (기본적인 HTML 태그 제거)
  - ConversationId 타입 검증

- **타입 안정성**: 타입 안정성 개선
  - `as any` 타입 단언 제거
  - 타임스탬프 처리용 타입 가드 추가
  - 메시지 타임스탬프 명시적 타입 변환

- **에러 처리**: 에러 처리 일관성 개선
  - 모든 API에서 통일된 에러 응답 형식
  - 사용자 친화적인 에러 메시지

- **문서화**: 개선 사항 체크리스트 추가
  - `IMPROVEMENTS.md` 생성 (향후 개선 사항 로드맵)
  - `README.md` 업데이트 (현재 문서 링크 정리)

### 변경 사항
- **로깅**: 디버그 로그를 개발 환경에서만 출력
  - 시간 디버그 로그는 `NODE_ENV === 'development'`일 때만 출력
  - 메시지 서비스 로그도 환경에 따라 조건부 출력

### 삭제 사항
- **불필요한 파일**: 프로젝트 파일 정리
  - `TODO.md` 삭제 (완료된 작업)
  - `PROJECT_PLAN.md` 삭제 (개발 계획서, 더 이상 필요 없음)
  - `docs/OWNER_API_간단설명.md` 삭제 (OWNER_API.md와 중복)

### 기술적 세부 사항

#### 시간 표시 수정
- **문제**: PostgreSQL 타임스탬프가 UTC가 아닌 로컬 시간으로 파싱됨
- **해결 방법**: 
  - 서버에서 타임스탬프를 ISO 형식으로 변환 (`2026-02-17T11:46:22.000Z`)
  - 프론트엔드 `formatTimeKST` 함수가 ISO 문자열을 올바르게 파싱
  - 모든 타임스탬프가 ISO 형식으로 일관되게 사용

#### 문의 유형 수정
- **문제**: `inquiry_type`이 conversations 테이블에서 항상 NULL
- **해결 방법**:
  - 모든 의도 유형에 대해 `handleChatQuery`에서 `updateConversationInquiryType` 호출 추가
  - conversationId 타입 변환 수정 (문자열과 숫자 모두 처리)
  - 초기 분류를 보존하기 위해 `inquiry_type IS NULL`일 때만 업데이트

#### 서버 타임존 수정
- **문제**: 서버가 UTC가 아닌 로컬 타임존 사용
- **해결 방법**:
  - 서버 시작 시 `process.env.TZ = 'UTC'` 설정
  - PostgreSQL 연결 풀에서 연결 시 타임존을 UTC로 설정
  - 메시지 INSERT 쿼리에서 `NOW() AT TIME ZONE 'UTC'` 사용

---

## 이전 변경 사항

완전한 기능 목록 및 프로젝트 상태는 `PROJECT_COMPLETION.md`를 참고하세요.
