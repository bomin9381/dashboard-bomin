/**
 * API 호출 훅 (선택 사용)
 * - 팀원: 비동기 API 호출 + 로딩/에러 상태가 필요할 때 이 훅을 확장해 사용하세요.
 * - 채팅/대시보드 등에서 데이터 페칭 시 활용 가능.
 */

import { useState, useCallback } from "react";
import { request } from "@/lib/api";

export interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

export function useApi<T = unknown>() {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const execute = useCallback(async (path: string, options?: Parameters<typeof request<T>>[1]) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await request<T>(path, options ?? {});
      setState({ data, loading: false, error: null });
      return data;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setState((s) => ({ ...s, loading: false, error }));
      throw error;
    }
  }, []);

  const reset = useCallback(() => {
    setState({ data: null, loading: false, error: null });
  }, []);

  return { ...state, execute, reset };
}
