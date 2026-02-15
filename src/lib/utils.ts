/**
 * 공통 유틸 - 클래스명 병합 등
 * - 팀원: 프로젝트 전역에서 사용할 작은 유틸을 여기에 추가해도 됩니다.
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

