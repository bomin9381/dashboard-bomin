"use client";

/**
 * 데이터 실시간 현황 페이지 - 스캐폴딩
 * - 팀원: 실시간 지표(WebSocket/폴링 등) 연동 및 UI를 이 페이지에서 구현하세요.
 */

export default function RealtimePage() {
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">데이터 실시간 현황</h1>
        <p className="text-muted-foreground mt-1">실시간 지표를 연결하세요</p>
      </div>

      <div className="bento-card flex flex-col items-center justify-center py-16">
        <p className="text-muted-foreground">실시간 현황 영역 (구현 예정)</p>
      </div>
    </div>
  );
}
