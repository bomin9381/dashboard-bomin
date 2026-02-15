/**
 * 사장님 DB API 클라이언트
 * 외부 시스템 API 호출용 서비스
 * 
 * ⚠️ 중요: Owner DB 응답은 한국어 키를 사용하므로,
 * 이 서비스에서 영어 필드로 변환하여 반환합니다.
 */

import axios from 'axios';

const OWNER_API_BASE_URL = process.env.OWNER_API_BASE_URL || 'http://3.39.239.142:3000';

interface OwnerApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

// Owner DB 응답 타입 (한국어 키)
interface OwnerProductResponse {
  상품ID: string;
  카테고리: string;
  상품명: string;
  브랜드: string;
  '정가(원)': number;
  '판매가(원)': number;
  '할인율(%)': number;
  재고수량: number;
  상품상태: string;
  등록일: string;
  최종수정일: string;
  상품설명: string;
  대표이미지URL: string;
  평점: number;
  리뷰수: number;
  판매수: number;
}

interface OwnerMemberResponse {
  회원ID: string;
  로그인ID: string;
  이름: string;
  이메일: string;
  전화번호: string;
  생년월일: string;
  성별: string;
  우편번호: string;
  기본주소: string;
  상세주소: string;
  가입일: string;
  최근로그인: string;
  회원등급: string;
  적립포인트: number;
  총주문수: number;
  '총주문금액(원)': number;
  상태: string;
  마케팅동의: string;
}

interface OwnerOrderTrackingResponse {
  주문ID: string;
  송장번호: string;
  택배사: string;
  배송상태: string;
  배송추적URL: string;
}

interface OwnerShipmentResponse {
  배송ID: string;
  주문ID: string;
  택배사: string;
  송장번호: string;
  배송상태: string;
  발송일: string;
  예상도착일: string;
  실제도착일: string;
  수령인: string;
  수령인연락처: string;
  배송주소: string;
  배송메모: string;
  배송추적URL: string;
}

// 변환된 응답 타입 (영어 키)
export interface ProductInfo {
  productId: string;
  category: string;
  name: string;
  brand: string;
  originalPrice: number;
  salePrice: number;
  discountRate: number;
  stock: number;
  status: string;
  registeredAt: string;
  updatedAt: string;
  description: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  salesCount: number;
}

export interface MemberInfo {
  memberId: string;
  loginId: string;
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  gender: string;
  zipCode: string;
  address: string;
  detailAddress: string;
  joinedAt: string;
  lastLoginAt: string;
  grade: string;
  points: number;
  totalOrders: number;
  totalOrderAmount: number;
  status: string;
  marketingConsent: string;
}

export interface OrderTrackingInfo {
  orderId: string;
  trackingNumber: string;
  carrier: string;
  status: string;
  trackingUrl: string;
}

export interface ShipmentInfo {
  shipmentId: string;
  orderId: string;
  carrier: string;
  trackingNumber: string;
  status: string;
  shippedAt: string;
  expectedArrivalAt: string;
  actualArrivalAt: string;
  recipient: string;
  recipientPhone: string;
  address: string;
  memo: string;
  trackingUrl: string;
}

/**
 * 상품 정보 조회
 */
export async function getProduct(productId: string): Promise<ProductInfo> {
  const res = await axios.get<OwnerApiResponse<OwnerProductResponse>>(
    `${OWNER_API_BASE_URL}/api/products/${productId}`
  );

  if (!res.data.success || !res.data.data) {
    throw new Error(res.data.message || '상품을 찾을 수 없습니다.');
  }

  const data = res.data.data;
  return {
    productId: data.상품ID,
    category: data.카테고리,
    name: data.상품명,
    brand: data.브랜드,
    originalPrice: data['정가(원)'],
    salePrice: data['판매가(원)'],
    discountRate: data['할인율(%)'],
    stock: data.재고수량,
    status: data.상품상태,
    registeredAt: data.등록일,
    updatedAt: data.최종수정일,
    description: data.상품설명,
    imageUrl: data.대표이미지URL,
    rating: data.평점,
    reviewCount: data.리뷰수,
    salesCount: data.판매수,
  };
}

/**
 * 회원 정보 조회
 */
export async function getMember(memberId: string): Promise<MemberInfo> {
  const res = await axios.get<OwnerApiResponse<OwnerMemberResponse>>(
    `${OWNER_API_BASE_URL}/api/members/${memberId}`
  );

  if (!res.data.success || !res.data.data) {
    throw new Error(res.data.message || '회원을 찾을 수 없습니다.');
  }

  const data = res.data.data;
  return {
    memberId: data.회원ID,
    loginId: data.로그인ID,
    name: data.이름,
    email: data.이메일,
    phone: data.전화번호,
    birthDate: data.생년월일,
    gender: data.성별,
    zipCode: data.우편번호,
    address: data.기본주소,
    detailAddress: data.상세주소,
    joinedAt: data.가입일,
    lastLoginAt: data.최근로그인,
    grade: data.회원등급,
    points: data.적립포인트,
    totalOrders: data.총주문수,
    totalOrderAmount: data['총주문금액(원)'],
    status: data.상태,
    marketingConsent: data.마케팅동의,
  };
}

/**
 * 회원 주문 및 송장번호 조회
 */
export async function getMemberOrders(memberId: string): Promise<OrderTrackingInfo[]> {
  const res = await axios.get<OwnerApiResponse<OwnerOrderTrackingResponse[]>>(
    `${OWNER_API_BASE_URL}/api/orders/member/${memberId}/tracking`
  );

  if (!res.data.success) {
    throw new Error(res.data.message || '주문 정보를 찾을 수 없습니다.');
  }

  const orders = res.data.data || [];
  return orders.map((item) => ({
    orderId: item.주문ID,
    trackingNumber: item.송장번호,
    carrier: item.택배사,
    status: item.배송상태,
    trackingUrl: item.배송추적URL,
  }));
}

/**
 * 송장번호로 배송정보 조회
 */
export async function getShipmentByTracking(trackingNumber: string): Promise<ShipmentInfo> {
  const res = await axios.get<OwnerApiResponse<OwnerShipmentResponse>>(
    `${OWNER_API_BASE_URL}/api/shipments/tracking/${trackingNumber}`
  );

  if (!res.data.success || !res.data.data) {
    throw new Error(res.data.message || '배송정보를 찾을 수 없습니다.');
  }

  const data = res.data.data;
  return {
    shipmentId: data.배송ID,
    orderId: data.주문ID,
    carrier: data.택배사,
    trackingNumber: data.송장번호,
    status: data.배송상태,
    shippedAt: data.발송일,
    expectedArrivalAt: data.예상도착일,
    actualArrivalAt: data.실제도착일,
    recipient: data.수령인,
    recipientPhone: data.수령인연락처,
    address: data.배송주소,
    memo: data.배송메모,
    trackingUrl: data.배송추적URL,
  };
}

/**
 * 배송조회 응답 포맷팅 (자연스러운 메시지로 변환)
 */
export function formatTrackingResponse(
  shipment: ShipmentInfo,
  options?: { includeDetails?: boolean }
): string {
  const { includeDetails = false } = options || {};
  
  let message = `📦 배송 상태: ${shipment.status}\n`;
  message += `택배사: ${shipment.carrier}\n`;
  message += `송장번호: ${shipment.trackingNumber}\n`;
  
  if (includeDetails) {
    if (shipment.shippedAt) {
      message += `발송일: ${shipment.shippedAt}\n`;
    }
    if (shipment.expectedArrivalAt) {
      message += `예상 도착일: ${shipment.expectedArrivalAt}\n`;
    }
    if (shipment.actualArrivalAt) {
      message += `실제 도착일: ${shipment.actualArrivalAt}\n`;
    }
    if (shipment.recipient) {
      message += `수령인: ${shipment.recipient}\n`;
    }
  }
  
  if (shipment.trackingUrl) {
    message += `\n배송 추적: ${shipment.trackingUrl}`;
  }
  
  return message;
}

/**
 * 여러 주문 배송조회 응답 포맷팅
 * 
 * @param orders 주문 목록
 * @param filterOption 필터 옵션 ('all' | 'in_progress' | 'latest')
 */
export function formatMultipleTrackingResponse(
  orders: OrderTrackingInfo[],
  filterOption: 'all' | 'in_progress' | 'latest' = 'all'
): string {
  if (orders.length === 0) {
    return '배송 중인 주문이 없습니다.';
  }
  
  // 필터링
  let filteredOrders = orders;
  
  if (filterOption === 'in_progress') {
    filteredOrders = orders.filter(
      order => order.status !== '배송완료' && order.status !== '취소'
    );
  } else if (filterOption === 'latest') {
    filteredOrders = [orders[0]]; // 가장 최근 주문만
  }
  
  if (filteredOrders.length === 0) {
    return '배송 중인 주문이 없습니다.';
  }
  
  // 단일 주문이면 상세 정보
  if (filteredOrders.length === 1) {
    const order = filteredOrders[0];
    return `📦 배송 상태: ${order.status}\n택배사: ${order.carrier}\n송장번호: ${order.trackingNumber}\n${order.trackingUrl ? `배송 추적: ${order.trackingUrl}` : ''}`;
  }
  
  // 여러 주문이면 리스트 형식
  let message = `총 ${filteredOrders.length}개의 배송 정보를 찾았습니다:\n\n`;
  
  filteredOrders.forEach((order, index) => {
    message += `${index + 1}. 주문번호: ${order.orderId}\n`;
    message += `   상태: ${order.status}\n`;
    message += `   택배사: ${order.carrier}\n`;
    message += `   송장번호: ${order.trackingNumber}\n`;
    if (order.trackingUrl) {
      message += `   추적: ${order.trackingUrl}\n`;
    }
    message += '\n';
  });
  
  return message;
}