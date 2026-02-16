"""
엑셀 파일을 PostgreSQL에 삽입하는 스크립트
"""
import sys
import os
import pandas as pd
from datetime import datetime
import json

try:
    import psycopg2
    from psycopg2.extras import execute_values
except ImportError:
    print("psycopg2가 설치되지 않았습니다. 설치 중...")
    os.system(f"{sys.executable} -m pip install psycopg2-binary")
    import psycopg2
    from psycopg2.extras import execute_values

# 환경 변수에서 DB 연결 정보 가져오기 (또는 직접 설정)
# 컨테이너: cs-chatbot-db
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': os.getenv('DB_PORT', '5432'),
    'database': os.getenv('DB_NAME', 'cs_chatbot'),
    'user': os.getenv('DB_USER', 'postgres'),
    'password': os.getenv('DB_PASSWORD', 'postgres123')
}

# Excel 파일 경로 (스크립트 기준 상위 폴더)
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
EXCEL_FILE = os.path.join(PROJECT_ROOT, "쇼핑몰_CS챗봇_더미데이터.xlsx")

def connect_db():
    """데이터베이스 연결"""
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        return conn
    except Exception as e:
        print(f"데이터베이스 연결 실패: {e}")
        sys.exit(1)

def insert_staff_users(conn, df):
    """상담원정보 → staff_users"""
    print("\n[상담원정보 → staff_users]")
    cursor = conn.cursor()
    
    # 컬럼 매핑
    # 상담원정보: ['상담원ID', '이름', '이메일', '부서', '직급', '상태', '전화번호', '근무시간', '담당카테고리', '월평균처리건수(건)', '평균만족도']
    # staff_users: id, name, email, role, created_at
    
    data = []
    staff_id_map = {}  # Excel 상담원ID -> DB id 매핑
    
    for _, row in df.iterrows():
        # role은 'admin' 또는 'agent'로 매핑 (직급이 '팀장'이면 admin, 나머지는 agent)
        role = 'admin' if '팀장' in str(row.get('직급', '')) else 'agent'
        excel_staff_id = str(row['상담원ID'])  # Excel의 상담원ID (예: 'AGT-007')
        email = str(row['이메일'])
        
        data.append((
            str(row['이름']),  # name
            email,  # email
            role,  # role
            datetime.now()  # created_at
        ))
    
    query = """
        INSERT INTO staff_users (name, email, role, created_at)
        VALUES %s
        ON CONFLICT (email) DO NOTHING
        RETURNING id, email
    """
    
    # 각 행을 개별 삽입하여 ID 매핑 생성
    for row_data in data:
        cursor.execute("""
            INSERT INTO staff_users (name, email, role, created_at)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
            RETURNING id, email
        """, row_data)
        
        result = cursor.fetchone()
        if result:
            db_id, db_email = result
            # Excel에서 해당 이메일을 가진 상담원ID 찾기
            matching_row = df[df['이메일'] == db_email]
            if not matching_row.empty:
                excel_staff_id = str(matching_row.iloc[0]['상담원ID'])
                staff_id_map[excel_staff_id] = db_id
    
    conn.commit()
    print(f"  [OK] {len(data)}명의 상담원 삽입 완료")
    cursor.close()
    return staff_id_map  # 매핑 반환

def insert_stores_and_channels(conn):
    """stores와 channels 기본 데이터 삽입"""
    print("\n[stores 및 channels 기본 데이터]")
    cursor = conn.cursor()
    
    # 1. stores: store_id = 1로 고정
    store_id = 1
    cursor.execute("""
        INSERT INTO stores (id, name, created_at)
        VALUES (%s, '테스트 쇼핑몰', NOW())
        ON CONFLICT (id) DO NOTHING
    """, (store_id,))
    
    if cursor.rowcount > 0:
        print(f"  [OK] 업체 생성 완료 (ID: {store_id})")
    else:
        print(f"  [OK] 기존 업체 사용 (ID: {store_id})")
    
    # 2. channels: 4개 생성
    channels_data = [
        (store_id, '메인 웹사이트', 'web'),
        (store_id, '모바일 앱', 'mobile'),
        (store_id, '카카오톡 채널', 'kakao'),
        (store_id, '챗봇 위젯', 'chatbot'),
    ]
    
    channel_id_map = {}  # name -> id 매핑
    for store_id_val, name, channel_type in channels_data:
        cursor.execute("""
            INSERT INTO channels (store_id, name, channel_type, created_at)
            VALUES (%s, %s, %s, NOW())
            ON CONFLICT DO NOTHING
            RETURNING id
        """, (store_id_val, name, channel_type))
        
        result = cursor.fetchone()
        if result:
            channel_id_map[name] = result[0]
        else:
            # 이미 존재하는 경우 ID 조회
            cursor.execute("""
                SELECT id FROM channels 
                WHERE store_id = %s AND name = %s
                LIMIT 1
            """, (store_id_val, name))
            result = cursor.fetchone()
            if result:
                channel_id_map[name] = result[0]
    
    conn.commit()
    print(f"  [OK] {len(channels_data)}개 채널 생성 완료")
    cursor.close()
    return store_id, channel_id_map

def insert_conversations(conn, df, store_id, channel_id_map):
    """채팅세션 → conversations"""
    print("\n[채팅세션 → conversations]")
    cursor = conn.cursor()
    
    # 연결경로 → channel_id 매핑
    # Excel에 "연결경로" 컬럼이 있으면 사용, 없으면 기본값 사용
    connection_path_map = {
        '웹채팅': '메인 웹사이트',
        '모바일앱': '모바일 앱',
        '카카오톡': '카카오톡 채널',
        '챗봇': '챗봇 위젯',
    }
    
    # 기본 채널 (연결경로가 없거나 매핑되지 않은 경우)
    default_channel_id = channel_id_map.get('메인 웹사이트', 1)
    
    # 컬럼 매핑
    # 채팅세션: ['채팅ID', '회원ID', '상담원ID', '시작시간', '종료시간', '채팅상태', '문의유형', '만족도', '해결여부', '종료사유', '연결경로']
    # conversations: id, store_id, channel_id, user_id, status, started_at, ended_at, inquiry_type, satisfaction_score, resolved
    
    data = []
    for _, row in df.iterrows():
        # 연결경로 → channel_id 매핑
        connection_path = str(row.get('연결경로', '')) if '연결경로' in df.columns else ''
        channel_name = connection_path_map.get(connection_path, '메인 웹사이트')
        channel_id = channel_id_map.get(channel_name, default_channel_id)
        # status 매핑
        chat_status = str(row.get('채팅상태', 'active'))
        if chat_status == '종료':
            status = 'closed'
        elif chat_status == '이관':
            status = 'handoff'
        else:
            status = 'active'
        
        # started_at, ended_at 파싱
        started_at = pd.to_datetime(row['시작시간']) if pd.notna(row.get('시작시간')) else datetime.now()
        ended_at = pd.to_datetime(row['종료시간']) if pd.notna(row.get('종료시간')) else None
        
        # inquiry_type 매핑
        inquiry_type_map = {
            '배송조회': '배송조회',
            '주문결제': '주문결제',
            '교환반품': '교환반품',
            '회원계정': '회원계정',
            '상품문의': '상품문의',
            '적립금쿠폰': '적립금쿠폰',
        }
        inquiry_type = inquiry_type_map.get(str(row.get('문의유형', '')), '기타')
        
        # satisfaction_score
        satisfaction_score = int(row['만족도']) if pd.notna(row.get('만족도')) else None
        
        # resolved
        resolved = str(row.get('해결여부', '')).strip() == '해결' if pd.notna(row.get('해결여부')) else None
        
        # user_id (회원ID가 있으면 사용, 없으면 NULL)
        user_id = str(row['회원ID']) if pd.notna(row.get('회원ID')) else None
        
        data.append((
            store_id,
            channel_id,
            user_id,
            status,
            started_at,
            ended_at,
            inquiry_type,
            satisfaction_score,
            resolved
        ))
    
    query = """
        INSERT INTO conversations (
            store_id, channel_id, user_id, status, started_at, ended_at,
            inquiry_type, satisfaction_score, resolved
        )
        VALUES %s
        RETURNING id
    """
    
    inserted_ids = []
    for row_data in data:
        cursor.execute("""
            INSERT INTO conversations (
                store_id, channel_id, user_id, status, started_at, ended_at,
                inquiry_type, satisfaction_score, resolved
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, row_data)
        inserted_ids.append(cursor.fetchone()[0])
    
    conn.commit()
    print(f"  [OK] {len(data)}개 대화 세션 삽입 완료")
    cursor.close()
    return inserted_ids

def insert_messages(conn, df, conversation_id_map):
    """채팅메시지 → messages"""
    print("\n[채팅메시지 → messages]")
    cursor = conn.cursor()
    
    # 컬럼 매핑
    # 채팅메시지: ['메시지ID', '채팅ID', '발신자구분', '발신자ID', '메시지내용', '발신시간', '메시지유형', '첨부파일URL']
    # messages: id, conversation_id, role, content, message_type, attachment_url, created_at
    
    data = []
    for _, row in df.iterrows():
        chat_id = str(row['채팅ID'])
        if chat_id not in conversation_id_map:
            continue
        
        conversation_id = conversation_id_map[chat_id]
        
        # role 매핑
        sender_type = str(row.get('발신자구분', ''))
        if sender_type == '봇':
            role = 'assistant'
        elif sender_type == '사용자':
            role = 'user'
        else:
            role = 'system'
        
        # message_type
        msg_type = str(row.get('메시지유형', 'text'))
        if msg_type == '이미지':
            message_type = 'image'
        elif msg_type == '시스템':
            message_type = 'system'
        else:
            message_type = 'text'
        
        content = str(row.get('메시지내용', ''))
        attachment_url = str(row['첨부파일URL']) if pd.notna(row.get('첨부파일URL')) else None
        created_at = pd.to_datetime(row['발신시간']) if pd.notna(row.get('발신시간')) else datetime.now()
        
        data.append((
            conversation_id,
            role,
            content,
            message_type,
            attachment_url,
            created_at
        ))
    
    query = """
        INSERT INTO messages (
            conversation_id, role, content, message_type, attachment_url, created_at
        )
        VALUES %s
    """
    
    execute_values(cursor, query, data)
    conn.commit()
    print(f"  [OK] {len(data)}개 메시지 삽입 완료")
    cursor.close()

def insert_handoff_tickets(conn, conversations_df, conversation_id_map, store_id, staff_id_map):
    """상담원 배정 케이스 → handoff_tickets"""
    print("\n[상담원 배정 케이스 → handoff_tickets]")
    cursor = conn.cursor()
    
    # 상담원ID가 있는 행만 필터링
    handoff_cases = conversations_df[conversations_df['상담원ID'].notna()]
    
    if len(handoff_cases) == 0:
        print("  [SKIP] 상담원 배정 케이스 없음")
        cursor.close()
        return
    
    data = []
    for _, row in handoff_cases.iterrows():
        chat_id = str(row['채팅ID'])
        if chat_id not in conversation_id_map:
            continue
        
        conversation_id = conversation_id_map[chat_id]
        # Excel 상담원ID를 DB id로 매핑
        excel_staff_id = str(row['상담원ID']) if pd.notna(row.get('상담원ID')) else None
        staff_id = staff_id_map.get(excel_staff_id) if excel_staff_id else None
        
        # status 매핑
        chat_status = str(row.get('채팅상태', 'active'))
        if chat_status == '종료':
            status = 'resolved'
        elif chat_status == '이관':
            status = 'pending'
        else:
            status = 'in_progress'
        
        # 해결여부 확인
        resolved = str(row.get('해결여부', '')).strip() == '해결' if pd.notna(row.get('해결여부')) else False
        if resolved:
            status = 'resolved'
        
        # 문의유형을 inquiry로 사용
        inquiry = str(row.get('문의유형', '문의')) if pd.notna(row.get('문의유형')) else '문의'
        
        # contact_info는 회원ID나 기본값 사용
        user_id = str(row['회원ID']) if pd.notna(row.get('회원ID')) else None
        contact_info = user_id if user_id else '미등록'
        
        # 시작시간을 created_at으로 사용
        created_at = pd.to_datetime(row['시작시간']) if pd.notna(row.get('시작시간')) else datetime.now()
        
        data.append((
            store_id,
            conversation_id,
            contact_info,
            inquiry,
            status,
            staff_id,
            created_at
        ))
    
    if len(data) == 0:
        print("  [SKIP] 매핑 가능한 상담원 배정 케이스 없음")
        cursor.close()
        return
    
    query = """
        INSERT INTO handoff_tickets (
            store_id, conversation_id, contact_info, inquiry, 
            status, assigned_to, created_at
        )
        VALUES %s
    """
    
    execute_values(cursor, query, data)
    conn.commit()
    print(f"  [OK] {len(data)}개 이관 티켓 삽입 완료")
    cursor.close()

def insert_documents(conn, faq_df, notice_df, store_id):
    """FAQ 및 공지사항 → documents"""
    print("\n[FAQ 및 공지사항 → documents]")
    cursor = conn.cursor()
    
    data = []
    
    # FAQ 삽입
    for _, row in faq_df.iterrows():
        data.append((
            store_id,
            str(row.get('제목', '')),
            str(row.get('답변', '')),
            json.dumps([])  # vector_ids는 빈 배열로 시작 (나중에 Pinecone에 업로드 후 업데이트)
        ))
    
    # 공지사항 삽입
    for _, row in notice_df.iterrows():
        data.append((
            store_id,
            str(row.get('제목', '')),
            str(row.get('내용', '')),
            json.dumps([])  # vector_ids는 빈 배열로 시작
        ))
    
    query = """
        INSERT INTO documents (store_id, title, content, vector_ids, created_at)
        VALUES %s
    """
    
    execute_values(cursor, query, [(d[0], d[1], d[2], d[3], datetime.now()) for d in data])
    conn.commit()
    print(f"  [OK] {len(data)}개 문서 삽입 완료 (FAQ: {len(faq_df)}, 공지사항: {len(notice_df)})")
    cursor.close()

def main():
    print("=" * 60)
    print("엑셀 파일 → PostgreSQL 데이터 삽입 스크립트")
    print("=" * 60)
    
    if not os.path.exists(EXCEL_FILE):
        print(f"[ERROR] 파일을 찾을 수 없습니다: {EXCEL_FILE}")
        sys.exit(1)
    
    # 데이터베이스 연결
    conn = connect_db()
    print("[OK] 데이터베이스 연결 성공")
    
    try:
        # 1. stores 및 channels 기본 데이터
        store_id, channel_id_map = insert_stores_and_channels(conn)
        
        # 2. 상담원정보
        staff_df = pd.read_excel(EXCEL_FILE, sheet_name='상담원정보')
        staff_id_map = insert_staff_users(conn, staff_df)  # 매핑 받기
        
        # 3. 채팅세션
        chat_df = pd.read_excel(EXCEL_FILE, sheet_name='채팅세션')
        conversation_ids = insert_conversations(conn, chat_df, store_id, channel_id_map)
        
        # conversation_id 매핑 생성 (채팅ID → DB id)
        conversation_id_map = {}
        for i, row in chat_df.iterrows():
            if i < len(conversation_ids):
                conversation_id_map[str(row['채팅ID'])] = conversation_ids[i]
        
        # 4. 채팅메시지
        msg_df = pd.read_excel(EXCEL_FILE, sheet_name='채팅메시지')
        insert_messages(conn, msg_df, conversation_id_map)
        
        # 5. handoff_tickets (상담원 배정 케이스)
        insert_handoff_tickets(conn, chat_df, conversation_id_map, store_id, staff_id_map)
        
        # 6. FAQ 및 공지사항
        faq_df = pd.read_excel(EXCEL_FILE, sheet_name='FAQ')
        notice_df = pd.read_excel(EXCEL_FILE, sheet_name='공지사항')
        insert_documents(conn, faq_df, notice_df, store_id)
        
        print("\n" + "=" * 60)
        print("[OK] 모든 데이터 삽입 완료!")
        print("=" * 60)
        
    except Exception as e:
        print(f"\n[ERROR] 오류 발생: {e}")
        import traceback
        traceback.print_exc()
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    main()
