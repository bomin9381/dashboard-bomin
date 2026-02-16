"use client";

/**
 * 문서 카드 컴포넌트
 */

import { FileText, Edit2, Trash2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Document } from "@/lib/api/documents";

interface DocumentCardProps {
  document: Document;
  onEdit: () => void;
  onDelete: () => void;
}

export function DocumentCard({ document, onEdit, onDelete }: DocumentCardProps) {
  const preview = document.content.substring(0, 100) + (document.content.length > 100 ? "..." : "");
  const createdAt = new Date(document.created_at).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="bento-card group hover:shadow-bento-lg transition-all duration-200 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-foreground truncate group-hover:text-primary transition-colors">
              {document.title || "(제목 없음)"}
            </h3>
          </div>
        </div>
      </div>

      {/* Content Preview */}
      <p className="text-sm text-muted-foreground mb-4 line-clamp-3">
        {preview || "(내용 없음)"}
      </p>

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-border/50">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" />
          <span>{createdAt}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            className="h-8 w-8"
            title="수정"
          >
            <Edit2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            title="삭제"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
