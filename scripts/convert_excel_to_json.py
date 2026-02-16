"""
Excel 더미 데이터를 JSON으로 변환하는 스크립트
Owner API Mock 데이터로 사용
"""

import pandas as pd
import json
import os
import sys

# 스크립트 기준 상위 폴더
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
EXCEL_FILE = os.path.join(PROJECT_ROOT, "쇼핑몰_CS챗봇_더미데이터.xlsx")

# 출력 폴더
OUTPUT_DIR = os.path.join(PROJECT_ROOT, "server", "data", "owner")
os.makedirs(OUTPUT_DIR, exist_ok=True)

def convert_sheet_to_json(sheet_name: str, output_filename: str):
    """Excel 시트를 JSON으로 변환"""
    try:
        df = pd.read_excel(EXCEL_FILE, sheet_name=sheet_name)
        data = df.to_dict(orient='records')
        
        output_path = os.path.join(OUTPUT_DIR, output_filename)
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        
        print(f"  ✅ {sheet_name} → {output_filename} ({len(data)}개)")
        return True
    except Exception as e:
        print(f"  ⚠️  {sheet_name} 시트 없음 또는 오류: {e}")
        return False

def main():
    print("=" * 60)
    print("📊 Excel → JSON 변환 스크립트")
    print("=" * 60)
    print(f"\n엑셀 파일: {EXCEL_FILE}")
    print(f"출력 폴더: {OUTPUT_DIR}\n")
    
    if not os.path.exists(EXCEL_FILE):
        print(f"❌ 엑셀 파일을 찾을 수 없습니다: {EXCEL_FILE}")
        sys.exit(1)
    
    # Excel 파일의 모든 시트 확인
    excel_file = pd.ExcelFile(EXCEL_FILE)
    print(f"📋 Excel 시트 목록:")
    for sheet in excel_file.sheet_names:
        print(f"  - {sheet}")
    print()
    
    # 변환할 시트 목록 (시트가 있으면 변환)
    sheets_to_convert = [
        ('회원정보', 'members.json'),
        ('주문정보', 'orders.json'),
        ('배송정보', 'shipments.json'),
        ('상품정보', 'products.json'),
    ]
    
    converted_count = 0
    for sheet_name, output_filename in sheets_to_convert:
        if convert_sheet_to_json(sheet_name, output_filename):
            converted_count += 1
    
    print("\n" + "=" * 60)
    print(f"✅ 변환 완료! ({converted_count}/{len(sheets_to_convert)}개 시트)")
    print(f"📁 출력 위치: {OUTPUT_DIR}")
    print("=" * 60)

if __name__ == "__main__":
    main()
