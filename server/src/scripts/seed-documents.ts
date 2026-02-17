/**
 * Documents 테이블 시드 데이터 삽입 스크립트
 * 
 * FAQ 12개 + 공지사항 8개 + 추가 FAQ 5개 삽입
 */

import { pool } from '../db/pool.js';
import { closePool } from '../db/pool.js';

async function seedDocuments() {
  const client = await pool.connect();
  
  try {
    console.log('============================================================');
    console.log('📚 Documents 시드 데이터 삽입 시작');
    console.log('============================================================\n');
    
    await client.query('BEGIN');
    
    // 1. 기존 더미 documents 삭제 (중복 방지)
    console.log('[1/3] 기존 documents 삭제 중...');
    const deleteResult = await client.query(
      'DELETE FROM documents WHERE store_id = 1'
    );
    console.log(`  ✅ ${deleteResult.rowCount}개 문서 삭제 완료\n`);
    
    // 2. FAQ + 공지사항 삽입
    console.log('[2/3] FAQ 및 공지사항 삽입 중...');
    
    const documents = [
      // FAQ 12개
      { title: '[FAQ] 배송은 얼마나 걸리나요?', content: '일반 배송은 결제 완료 후 1~3영업일 소요됩니다. 도서산간 지역은 1~2일 추가 소요될 수 있습니다.' },
      { title: '[FAQ] 배송비는 얼마인가요?', content: '5만원 이상 구매 시 무료배송이며, 미만 시 3,000원의 배송비가 부과됩니다.' },
      { title: '[FAQ] 배송 조회는 어떻게 하나요?', content: '마이페이지 > 주문내역에서 송장번호를 확인하시거나, 주문번호를 채팅에 입력해주시면 조회해드립니다.' },
      { title: '[FAQ] 교환/반품은 어떻게 하나요?', content: '상품 수령 후 7일 이내 마이페이지에서 신청 가능합니다. 단순변심 시 왕복 배송비(6,000원)는 고객 부담입니다.' },
      { title: '[FAQ] 불량 상품을 받았어요.', content: '불량 사진을 첨부하여 CS채팅으로 접수해주시면 무료 교환/반품 처리해드립니다.' },
      { title: '[FAQ] 어떤 결제 수단을 사용할 수 있나요?', content: '신용카드, 체크카드, 카카오페이, 네이버페이, 토스페이, 삼성페이, 무통장입금을 지원합니다.' },
      { title: '[FAQ] 주문 취소는 어떻게 하나요?', content: '상품준비중 단계까지 마이페이지에서 직접 취소 가능합니다. 이후 단계는 CS채팅으로 문의해주세요.' },
      { title: '[FAQ] 회원 등급 기준이 뭔가요?', content: '최근 6개월 구매금액 기준: BRONZE(0~), SILVER(10만~), GOLD(30만~), VIP(50만~), VVIP(100만~)' },
      { title: '[FAQ] 비밀번호를 잊어버렸어요.', content: '로그인 페이지의 비밀번호 찾기를 통해 가입 이메일로 재설정 링크를 받으실 수 있습니다.' },
      { title: '[FAQ] 적립금은 언제 사용 가능한가요?', content: '배송완료 후 7일 뒤 자동 적립되며, 1,000원 이상부터 사용 가능합니다. 유효기간은 적립일로부터 1년입니다.' },
      { title: '[FAQ] 쿠폰이 적용되지 않아요.', content: '쿠폰별 최소 주문금액, 사용기한, 적용 카테고리를 확인해주세요. 일부 쿠폰은 특정 상품에만 적용됩니다.' },
      { title: '[FAQ] 고객센터 운영시간은 어떻게 되나요?', content: '챗봇은 24시간 이용 가능하며, 상담원 연결은 평일 09:00~22:00(공휴일 제외)에 가능합니다.' },
      
      // 공지사항 8개
      { title: '[공지] 2025 설 연휴 배송 안내', content: '1/27~1/30 택배 휴무로 인한 배송 지연 안내입니다. 해당 기간 주문은 배송이 지연될 수 있습니다.' },
      { title: '[공지] 시스템 점검 안내 (2/10)', content: '2/10(월) 02:00~06:00 서버 점검 예정입니다. 해당 시간 서비스 이용이 불가합니다.' },
      { title: '[공지] 신규 회원 웰컴 쿠폰 이벤트', content: '가입 시 10% 할인쿠폰이 자동 지급됩니다.' },
      { title: '[공지] 개인정보처리방침 변경 안내', content: '2025년 2월 1일부 개인정보처리방침이 변경됩니다.' },
      { title: '[공지] 2월 브랜드 위크 최대 50% 할인', content: '2/1~2/14 인기 브랜드 특가 세일이 진행됩니다.' },
      { title: '[공지] 반품/교환 정책 업데이트', content: '반품 신청 기간이 7일에서 10일로 확대되었습니다.' },
      { title: '[공지] 앱 업데이트 안내 (v3.2.0)', content: '채팅 상담 기능 개선 및 배송 알림 기능이 추가되었습니다.' },
      { title: '[공지] 리뷰 이벤트 - 포토리뷰 적립금 2배', content: '기간 내 포토리뷰 작성 시 적립금이 2배 지급됩니다.' },
      
      // 추가 FAQ 5개
      { title: '회원 ID 확인 방법', content: '회원 ID는 마이페이지 → 회원정보에서 확인 가능합니다. MEM-0001 형식입니다.' },
      { title: '배송조회 방법', content: '챗봇에서 회원 ID를 입력하시면 배송 현황을 확인할 수 있습니다.' },
      { title: '주문 취소 방법', content: '배송 준비 전에는 마이페이지 → 주문내역에서 취소 가능합니다. 배송 시작 후에는 상담원 연결을 이용해주세요.' },
      { title: '포인트 사용 방법', content: '적립금은 결제 시 사용 가능하며 유효기간은 1년입니다.' },
      { title: '챗봇 이용 안내', content: '이 챗봇은 배송조회, 반품/교환, 상품 문의, 상담원 연결을 도와드립니다.' },
    ];
    
    for (const doc of documents) {
      await client.query(
        `INSERT INTO documents (store_id, title, content, vector_ids, created_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [1, doc.title, doc.content, '[]']
      );
    }
    
    console.log(`  ✅ ${documents.length}개 문서 삽입 완료\n`);
    
    await client.query('COMMIT');
    
    console.log('[3/3] 완료!');
    console.log('============================================================');
    console.log(`✅ 총 ${documents.length}개 문서 삽입 완료`);
    console.log('============================================================');
    console.log('\n다음 단계: npm run embed 실행하여 Pinecone 재임베딩');
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ 오류 발생:', error.message);
    throw error;
  } finally {
    client.release();
    await closePool();
  }
}

// 스크립트 실행
seedDocuments()
  .then(() => {
    console.log('\n✅ 시드 데이터 삽입 완료');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ 시드 데이터 삽입 실패:', error);
    process.exit(1);
  });
