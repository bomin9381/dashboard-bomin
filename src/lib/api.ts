/**
 * API 클라이언트 공통 모듈
 * - 팀원: 모든 API 호출은 이 파일의 getBaseUrl(), request()를 사용해 공통 처리하세요.
 * - 환경 변수: .env.local에 NEXT_PUBLIC_API_BASE_URL 설정
 */

const getBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
};

export type RequestMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method?: RequestMethod;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * 커스텀 API 에러 클래스
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public statusText?: string,
    public data?: any
  ) {
    super(message);
    this.name = "ApiError";
  }

  /**
   * 사용자 친화적 에러 메시지 반환
   */
  getUserMessage(): string {
    if (this.statusCode === 404) {
      return "요청한 정보를 찾을 수 없습니다.";
    }
    if (this.statusCode === 400) {
      return "잘못된 요청입니다. 입력 내용을 확인해주세요.";
    }
    if (this.statusCode === 401) {
      return "인증이 필요합니다. 다시 로그인해주세요.";
    }
    if (this.statusCode === 403) {
      return "접근 권한이 없습니다.";
    }
    if (this.statusCode === 500) {
      return "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
    }
    if (this.statusCode === 503) {
      return "서비스를 일시적으로 사용할 수 없습니다. 잠시 후 다시 시도해주세요.";
    }
    return this.message || "오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
  }
}

/**
 * 네트워크 에러 클래스
 */
export class NetworkError extends Error {
  constructor(message: string = "네트워크 연결을 확인해주세요.") {
    super(message);
    this.name = "NetworkError";
  }
}

/**
 * 공통 fetch 래퍼. 에러 처리, JSON 직렬화를 일괄 적용합니다.
 * - 네트워크 오류와 서버 오류를 구분하여 처리
 * - 사용자 친화적 에러 메시지 제공
 */
export async function request<T = unknown>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const base = getBaseUrl().replace(/\/$/, "");
  const url = path.startsWith("http") ? path : `${base}${path.startsWith("/") ? path : `/${path}`}`;
  const { method = "GET", body, headers = {} } = options;

  const config: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };
  if (body !== undefined && method !== "GET") {
    config.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, config);
    
    // 응답이 성공이 아닌 경우
    if (!response.ok) {
      let errorData: any = null;
      const contentType = response.headers.get("content-type");
      
      // JSON 응답인 경우 에러 데이터 파싱 시도
      if (contentType?.includes("application/json")) {
        try {
          errorData = await response.json();
        } catch {
          // JSON 파싱 실패는 무시
        }
      }
      
      // 서버에서 제공한 에러 메시지가 있으면 사용
      const errorMessage = errorData?.error?.message || errorData?.message || response.statusText;
      
      throw new ApiError(
        errorMessage || `API 오류: ${response.status}`,
        response.status,
        response.statusText,
        errorData
      );
    }

    const contentType = response.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      return response.json() as Promise<T>;
    }
    return response.text() as Promise<T>;
  } catch (error) {
    // fetch 자체가 실패한 경우 (네트워크 오류)
    if (error instanceof TypeError && error.message.includes("fetch")) {
      throw new NetworkError("네트워크 연결을 확인해주세요. 인터넷 연결 상태를 확인하세요.");
    }
    
    // 이미 ApiError나 NetworkError인 경우 그대로 throw
    if (error instanceof ApiError || error instanceof NetworkError) {
      throw error;
    }
    
    // 기타 오류
    throw new Error(error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.");
  }
}

/** GET 요청 헬퍼 */
export function get<T = unknown>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
  return request<T>(path, { ...options, method: "GET" });
}

/** POST 요청 헬퍼 */
export function post<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
  return request<T>(path, { ...options, method: "POST", body });
}

/** PATCH 요청 헬퍼 */
export function patch<T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) {
  return request<T>(path, { ...options, method: "PATCH", body });
}

/** DELETE 요청 헬퍼 */
export function del<T = unknown>(path: string, options?: Omit<RequestOptions, "method" | "body">) {
  return request<T>(path, { ...options, method: "DELETE" });
}
