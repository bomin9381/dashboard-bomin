"use client";

/**
 * 문의 유형별 차트
 */

import { BarChart3 } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import type { InquiryTypeStats } from "@/types/admin";

interface InquiryChartProps {
  data: InquiryTypeStats[];
}

export function InquiryChart({ data }: InquiryChartProps) {
  const chartData = data.map((item) => ({
    type: item.inquiryType || "기타",
    count: item.count,
  }));

  return (
    <div className="bento-card h-full animate-fade-in">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-xl bg-accent">
          <BarChart3 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">문의 유형별 현황</h3>
          <p className="text-sm text-muted-foreground">오늘 접수된 문의 유형</p>
        </div>
      </div>

      <div className="h-64 w-full flex items-center justify-center">
        {chartData.length === 0 ? (
          <p className="text-sm text-muted-foreground">데이터가 없습니다</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="type"
                tick={{ fontSize: 12 }}
                stroke="hsl(var(--muted-foreground))"
                angle={-45}
                textAnchor="end"
                height={80}
              />
              <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 12,
                }}
                labelStyle={{ color: "hsl(var(--foreground))" }}
              />
              <Bar
                dataKey="count"
                fill="hsl(var(--primary))"
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
