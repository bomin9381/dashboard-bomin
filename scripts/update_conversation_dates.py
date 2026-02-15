"""
대화 세션의 날짜를 오늘 날짜로 업데이트하는 스크립트
더미 데이터를 오늘 날짜로 맞춰서 대시보드에 표시되도록 함
"""

import sys
import os
from datetime import datetime, timedelta

try:
    import psycopg2
except ImportError:
    print("psycopg2가 설치되지 않았습니다. 설치 중...")
    os.system(f"{sys.executable} -m pip install psycopg2-binary")
    import psycopg2

# DB 연결 정보
DB_CONFIG = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'port': os.getenv('DB_PORT', '5432'),
    'database': os.getenv('DB_NAME', 'cs_chatbot'),
    'user': os.getenv('DB_USER', 'postgres'),
    'password': os.getenv('DB_PASSWORD', 'postgres123')
}

def connect_db():
    """데이터베이스 연결"""
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        return conn
    except Exception as e:
        print(f"데이터베이스 연결 실패: {e}")
        sys.exit(1)

def update_conversation_dates(conn):
    """대화 세션의 날짜를 오늘 날짜로 업데이트"""
    cursor = conn.cursor()
    
    try:
        # 현재 대화 세션 수 확인
        cursor.execute("SELECT COUNT(*) FROM conversations")
        total_count = cursor.fetchone()[0]
        print(f"총 {total_count}개의 대화 세션이 있습니다.")
        
        if total_count == 0:
            print("업데이트할 데이터가 없습니다.")
            return
        
        # 오늘 날짜의 시작 시간과 종료 시간 계산
        today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        
        # 각 대화 세션의 원래 시간 차이를 유지하면서 오늘 날짜로 이동
        cursor.execute("""
            SELECT id, started_at, ended_at 
            FROM conversations 
            ORDER BY started_at
            LIMIT 1
        """)
        first_conv = cursor.fetchone()
        
        if first_conv:
            first_started_at = first_conv[1]
            if first_started_at:
                first_date = first_started_at.replace(hour=0, minute=0, second=0, microsecond=0)
                time_offset = today_start - first_date
                offset_days = time_offset.days
                
                # 모든 대화 세션의 날짜를 오늘 기준으로 업데이트
                # 시간은 원래 시간을 유지하되, 날짜만 오늘로 변경
                cursor.execute("""
                    UPDATE conversations
                    SET 
                        started_at = started_at + INTERVAL '%s days',
                        ended_at = CASE 
                            WHEN ended_at IS NOT NULL 
                            THEN ended_at + INTERVAL '%s days'
                            ELSE NULL
                        END
                    WHERE started_at IS NOT NULL
                """, (offset_days, offset_days))
                
                updated_count = cursor.rowcount
                conn.commit()
                
                print(f"[OK] {updated_count}개의 대화 세션 날짜를 오늘 날짜로 업데이트했습니다.")
                
                # 메시지의 날짜도 함께 업데이트
                cursor.execute("""
                    UPDATE messages
                    SET created_at = created_at + INTERVAL '%s days'
                    FROM conversations
                    WHERE messages.conversation_id = conversations.id
                """, (offset_days,))
            
            msg_updated_count = cursor.rowcount
            conn.commit()
            
            print(f"[OK] {msg_updated_count}개의 메시지 날짜를 업데이트했습니다.")
        else:
            print("대화 세션을 찾을 수 없습니다.")
            
    except Exception as e:
        print(f"[ERROR] 오류 발생: {e}")
        conn.rollback()
        raise
    finally:
        cursor.close()

def main():
    print("=" * 60)
    print("대화 세션 날짜 업데이트 스크립트")
    print("=" * 60)
    
    conn = connect_db()
    print("[OK] 데이터베이스 연결 성공")
    
    try:
        update_conversation_dates(conn)
        print("\n" + "=" * 60)
        print("[OK] 업데이트 완료!")
        print("=" * 60)
    except Exception as e:
        print(f"\n[ERROR] 오류 발생: {e}")
        import traceback
        traceback.print_exc()
    finally:
        conn.close()

if __name__ == "__main__":
    main()
