"use client";

/**
 * 요약 카드 - 대시보드용 공통 UI
 * - 팀원: value, subtitle, trend 등은 페이지에서 API/상태와 연결해 전달하세요.
 */

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SummaryCardProps {
  title: string;
  value: string | number;
  subtitle: string;
  icon: LucideIcon;
  href?: string; // 클릭 시 이동할 링크
  variant?: "default" | "highlight";
  trend?: {
    value: number;
    isPositive: boolean;
  };
}

export function SummaryCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  href, 
  trend, 
  variant = "default" 
}: SummaryCardProps) {
  const content = (
    <div
      className={cn(
        "bento-card h-full animate-fade-in",
        variant === "highlight" && "bg-gradient-to-br from-primary/10 to-emerald-light/40 border-primary/20",
        href && "cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-[1.02]",
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <h3 className="text-3xl font-bold text-foreground">{value}</h3>
            {trend && (
              <span
                className={cn(
                  "text-sm font-semibold",
                  trend.isPositive ? "text-emerald-600" : "text-destructive",
                )}
              >
                {trend.isPositive ? "+" : "-"}
                {trend.value}%
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-2">{subtitle}</p>
        </div>

        <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
          <Icon className="h-6 w-6 text-primary" />
        </div>
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}
