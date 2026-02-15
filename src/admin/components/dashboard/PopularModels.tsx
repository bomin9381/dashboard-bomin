"use client";

/**
 * 인기 항목 목록 - 클린 베이스
 * - 팀원: 목록 데이터를 API/상태에서 가져와 연결하세요. 현재는 빈 목록입니다.
 */

import { Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChartDataPoint } from "@/types/admin";

const items: ChartDataPoint[] = [];

export function PopularModels() {
  const max = items.length ? Math.max(...items.map((m) => Number(m.value))) : 0;

  return (
    <div className="bento-card h-full animate-fade-in">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-xl bg-accent">
          <Smartphone className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">인기 항목</h3>
          <p className="text-sm text-muted-foreground">기준 데이터 연결 예정</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">데이터가 없습니다</p>
      ) : (
        <div className="space-y-4">
          {items.map((m) => (
            <div key={String(m.label)} className="p-3 rounded-xl bg-secondary/40 border border-border/50">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-foreground">{m.label}</p>
                <span className="text-xs text-muted-foreground">{m.value}건</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1 h-2 bg-border/40 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${max ? Math.round((Number(m.value) / max) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
