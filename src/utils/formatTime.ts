/**
 * 프론트엔드 시간 표시 유틸 (KST 고정)
 * 
 * ⚠️ 안정성: 메시지 시간은 고정되어야 하므로, 항상 시간만 표시
 * DB에서 받은 UTC 시간을 KST로 정확히 변환
 */

export function formatTimeKST(dateInput?: string | Date | null): string {
  if (!dateInput) return '날짜 정보 없음';

  let date: Date;
  
  if (dateInput instanceof Date) {
    // Date 객체는 내부적으로 UTC timestamp를 저장
    // ISO 형식으로 변환 후 다시 파싱하여 UTC로 명시
    date = new Date(dateInput.toISOString());
  } else if (typeof dateInput === 'string') {
    // 서버에서 ISO 형식으로 받음: '2026-02-17T11:46:22.000Z'
    // ISO 형식이 아니면 변환
    let utcString = dateInput.trim();
    
    if (!utcString.endsWith('Z') && !utcString.includes('+') && !utcString.includes('-', 10)) {
      // '2026-02-17 11:46:22' 형식을 '2026-02-17T11:46:22Z'로 변환
      utcString = utcString.replace(' ', 'T');
      if (!utcString.endsWith('Z')) {
        utcString += 'Z';
      }
    }
    
    date = new Date(utcString);
  } else {
    date = new Date(dateInput);
  }
  
  if (Number.isNaN(date.getTime())) {
    console.error('[formatTimeKST] 유효하지 않은 날짜:', dateInput);
    return '날짜 정보 없음';
  }

  // KST로 변환하여 시간만 표시
  // Date 객체는 내부적으로 UTC timestamp이므로, timeZone 옵션으로 자동 변환
  return date.toLocaleTimeString('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * 티켓 날짜 포맷팅 함수 (상세 날짜 표시)
 * 날짜와 시간을 모두 표시 (KST)
 */
export function formatTicketDate(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '날짜 정보 없음';
  
  const date = dateStr instanceof Date ? dateStr : new Date(dateStr);
  if (isNaN(date.getTime())) return '날짜 정보 없음';
  
  return date.toLocaleString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

