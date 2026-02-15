"""
PostgreSQL 스키마 생성 스크립트
Docker로 실행한 PostgreSQL에 스키마를 생성합니다.
"""
import sys
import os
import re

try:
    import psycopg2
except ImportError:
    print("psycopg2가 설치되지 않았습니다.")
    print("설치 명령: pip install psycopg2-binary")
    sys.exit(1)

# Docker PostgreSQL 연결 정보
# 컨테이너: cs-chatbot-db
DB_CONFIG = {
    'host': 'localhost',
    'port': '5432',
    'database': 'cs_chatbot',
    'user': 'postgres',
    'password': 'postgres123'
}

SCHEMA_FILE = 'docs/schema.sql'

def split_sql_statements(sql_content):
    """SQL 내용을 개별 문장으로 분리"""
    # 주석 제거 (-- 로 시작하는 줄)
    lines = []
    for line in sql_content.split('\n'):
        stripped = line.strip()
        # 빈 줄이나 주석만 있는 줄은 건너뛰기
        if not stripped or stripped.startswith('--'):
            continue
        # 인라인 주석 제거 (-- 이후 부분)
        if '--' in stripped:
            stripped = stripped[:stripped.index('--')].strip()
        if stripped:
            lines.append(stripped)
    
    # 세미콜론으로 문장 분리
    full_sql = ' '.join(lines)
    # 세미콜론으로 분리하되, 문자열 안의 세미콜론은 제외
    statements = []
    current = []
    in_string = False
    quote_char = None
    
    for char in full_sql:
        if char in ("'", '"') and (not current or current[-1] != '\\'):
            if not in_string:
                in_string = True
                quote_char = char
            elif char == quote_char:
                in_string = False
                quote_char = None
            current.append(char)
        elif char == ';' and not in_string:
            stmt = ''.join(current).strip()
            if stmt:
                statements.append(stmt)
            current = []
        else:
            current.append(char)
    
    # 마지막 문장
    if current:
        stmt = ''.join(current).strip()
        if stmt:
            statements.append(stmt)
    
    return statements

def main():
    print("=" * 60)
    print("PostgreSQL 스키마 생성")
    print("=" * 60)
    
    # 스키마 파일 확인
    if not os.path.exists(SCHEMA_FILE):
        print(f"[ERROR] 스키마 파일을 찾을 수 없습니다: {SCHEMA_FILE}")
        sys.exit(1)
    
    # 스키마 파일 읽기
    print(f"\n[1/3] 스키마 파일 읽기: {SCHEMA_FILE}")
    with open(SCHEMA_FILE, 'r', encoding='utf-8') as f:
        schema_sql = f.read()
    
    # 데이터베이스 연결
    print(f"\n[2/3] 데이터베이스 연결 중...")
    print(f"  호스트: {DB_CONFIG['host']}")
    print(f"  데이터베이스: {DB_CONFIG['database']}")
    
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        print("  [OK] 연결 성공!")
    except psycopg2.OperationalError as e:
        print(f"  [ERROR] 연결 실패: {e}")
        print("\n해결 방법:")
        print("  1. Docker 컨테이너가 실행 중인지 확인: docker ps")
        print("  2. 컨테이너 시작: docker start cs-chatbot-db")
        sys.exit(1)
    
    # 스키마 실행
    print(f"\n[3/3] 스키마 생성 중...")
    try:
        statements = split_sql_statements(schema_sql)
        print(f"  총 {len(statements)}개 SQL 문 실행")
        
        success_count = 0
        for i, statement in enumerate(statements, 1):
            try:
                cursor.execute(statement)
                success_count += 1
                if i % 3 == 0 or i == len(statements):
                    print(f"  진행: {i}/{len(statements)}")
            except psycopg2.Error as e:
                error_msg = str(e).lower()
                if 'already exists' in error_msg:
                    success_count += 1
                    # 이미 존재하는 것은 무시
                else:
                    print(f"  [ERROR] SQL 문 {i} 실행 실패: {e}")
                    print(f"  문장 미리보기: {statement[:100]}...")
                    conn.rollback()
                    raise
        
        conn.commit()
        print(f"  [OK] 스키마 생성 완료! ({success_count}/{len(statements)} 성공)")
        
        # 생성된 테이블 확인
        cursor.execute("""
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name;
        """)
        tables = [row[0] for row in cursor.fetchall()]
        
        print(f"\n생성된 테이블 ({len(tables)}개):")
        for table in tables:
            print(f"  - {table}")
        
    except Exception as e:
        print(f"  [ERROR] 오류 발생: {e}")
        conn.rollback()
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        cursor.close()
        conn.close()
    
    print("\n" + "=" * 60)
    print("[OK] 완료!")
    print("=" * 60)

if __name__ == "__main__":
    main()
