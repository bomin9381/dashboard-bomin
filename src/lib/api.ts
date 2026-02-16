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
 * 공통 fetch 래퍼. 에러 처리, JSON 직렬화를 일괄 적용합니다.
 * TODO: 팀원이 필요 시 인증 헤더, 재시도 로직 등을 여기서 확장하세요.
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

  const response = await fetch(url, config);
  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  const contentType = response.headers.get("content-type");
  if (contentType?.includes("application/json")) {
    return response.json() as Promise<T>;
  }
  return response.text() as Promise<T>;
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
