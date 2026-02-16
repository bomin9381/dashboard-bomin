"use client";

/**
 * 문서 관리 페이지
 */

import { useState, useEffect } from "react";
import { Plus, FileText, Edit2, Trash2, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDocuments, deleteDocument, type Document } from "@/lib/api/documents";
import { toast } from "sonner";
import { DocumentModal } from "@/admin/components/documents/DocumentModal";
import { DocumentCard } from "@/admin/components/documents/DocumentCard";

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<Document | null>(null);

  // 문서 목록 로드
  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const data = await getDocuments(1); // storeId = 1
      setDocuments(data);
    } catch (error) {
      console.error("문서 로딩 오류:", error);
      toast.error("문서를 불러올 수 없습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 문서 추가 모달 열기
  const handleAdd = () => {
    setEditingDocument(null);
    setIsModalOpen(true);
  };

  // 문서 수정 모달 열기
  const handleEdit = (document: Document) => {
    setEditingDocument(document);
    setIsModalOpen(true);
  };

  // 문서 삭제
  const handleDelete = async (id: number) => {
    if (!confirm("정말 이 문서를 삭제하시겠습니까?")) {
      return;
    }

    try {
      await deleteDocument(id);
      toast.success("문서가 삭제되었습니다.");
      loadDocuments();
    } catch (error) {
      console.error("문서 삭제 오류:", error);
      toast.error("문서 삭제에 실패했습니다.");
    }
  };

  // 모달 닫기
  const handleModalClose = () => {
    setIsModalOpen(false);
    setEditingDocument(null);
  };

  // 모달 저장 완료
  const handleModalSave = () => {
    loadDocuments();
    handleModalClose();
  };

  // 검색 필터링
  const filteredDocuments = documents.filter((doc) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      doc.title.toLowerCase().includes(query) ||
      doc.content.toLowerCase().includes(query)
    );
  });

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">문서 관리</h1>
        <p className="text-muted-foreground mt-1">FAQ 및 공지사항을 관리하세요</p>
      </div>

      {/* Search & Add Button */}
      <div className="bento-card mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="제목 또는 내용으로 검색"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 rounded-xl bg-secondary/50 border-border"
            />
          </div>

          {/* Add Button */}
          <Button
            onClick={handleAdd}
            className="h-11 px-6 rounded-xl"
          >
            <Plus className="h-4 w-4 mr-2" />
            문서 추가
          </Button>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center gap-2 mb-4 text-muted-foreground">
        <FileText className="h-4 w-4" />
        <span className="text-sm">
          {loading ? "로딩 중..." : `${filteredDocuments.length}개의 문서`}
        </span>
      </div>

      {/* Documents List */}
      {loading ? (
        <div className="bento-card text-center py-12">
          <Loader2 className="h-8 w-8 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">문서를 불러오는 중...</p>
        </div>
      ) : filteredDocuments.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocuments.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onEdit={() => handleEdit(doc)}
              onDelete={() => handleDelete(doc.id)}
            />
          ))}
        </div>
      ) : (
        <div className="bento-card text-center py-12">
          <div className="w-16 h-16 rounded-2xl bg-secondary mx-auto flex items-center justify-center mb-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium text-foreground">문서가 없습니다</h3>
          <p className="text-muted-foreground mt-1">
            {searchQuery ? "검색 결과가 없습니다" : "새 문서를 추가해보세요"}
          </p>
        </div>
      )}

      {/* Document Modal */}
      {isModalOpen && (
        <DocumentModal
          document={editingDocument}
          onClose={handleModalClose}
          onSave={handleModalSave}
        />
      )}
    </div>
  );
}
