/**
 * 사장님 DB API 클라이언트
 * 외부 시스템 API 호출용 서비스
 * 
 * ⚠️ 중요: Owner DB 응답은 한국어 키를 사용하므로,
 * 이 서비스에서 영어 필드로 변환하여 반환합니다.
 * 
 * 🧪 Mock 모드: USE_MOCK_OWNER_API=true로 명시적으로 설정했을 때만 Mock 데이터 반환
 * 기본값은 실제 Owner API 사용 (http://3.39.239.142:3000)
 */

import axios from 'axios';

const OWNER_API_BASE_URL = process.env.OWNER_API_BASE_URL || 'http://3.39.239.142:3000';
// Mock 모드는 명시적으로 USE_MOCK_OWNER_API=true로 설정했을 때만 사용
// 기본값은 실제 API 사용
const USE_MOCK = process.env.USE_MOCK_OWNER_API === 'true';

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
 * 상품명으로 상품 검색
 */
export async function searchProductByName(name: string): Promise<ProductInfo[]> {
  // 🧪 Mock 모드
  if (USE_MOCK) {
    const productsData = loadJsonFile<any>(PRODUCTS_JSON);
    if (productsData) {
      // Excel 데이터에서 상품명으로 검색
      const matched = productsData
        .filter((p: any) => p['상품명']?.includes(name))
        .map((p: any) => ({
          productId: p['상품ID'],
          category: p['카테고리'] || '',
          name: p['상품명'] || '',
          brand: p['브랜드'] || '',
          originalPrice: p['정가(원)'] || 0,
          salePrice: p['판매가(원)'] || 0,
          discountRate: p['할인율(%)'] || 0,
          stock: p['재고수량'] || 0,
          status: p['상품상태'] || '',
          registeredAt: p['등록일'] || '',
          updatedAt: p['최종수정일'] || '',
          description: p['상품설명'] || '',
          imageUrl: p['대표이미지URL'] || '',
          rating: p['평점'] || 0,
          reviewCount: p['리뷰수'] || 0,
          salesCount: p['판매수'] || 0,
        }));
      return matched;
    }
    return [];
  }
  
  // 실제 API 호출 (상품명 검색 엔드포인트가 있다고 가정)
  try {
    const res = await axios.get<OwnerApiResponse<OwnerProductResponse[]>>(
      `${OWNER_API_BASE_URL}/api/products?name=${encodeURIComponent(name)}`
    );
    
    if (!res.data.success || !res.data.data) {
      return [];
    }
    
    return res.data.data.map((item) => ({
      productId: item.상품ID,
      category: item.카테고리,
      name: item.상품명,
      brand: item.브랜드,
      originalPrice: item['정가(원)'],
      salePrice: item['판매가(원)'],
      discountRate: item['할인율(%)'],
      stock: item.재고수량,
      status: item.상품상태,
      registeredAt: item.등록일,
      updatedAt: item.최종수정일,
      description: item.상품설명,
      imageUrl: item.대표이미지URL,
      rating: item.평점,
      reviewCount: item.리뷰수,
      salesCount: item.판매수,
    }));
  } catch (error) {
    console.error('[Owner API] 상품명 검색 실패:', error);
    return [];
  }
}

/**
 * 상품 정보 조회
 */
export async function getProduct(productId: string): Promise<ProductInfo> {
  // 🧪 Mock 모드
  if (USE_MOCK) {
    return getMockProduct(productId);
  }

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
  // 🧪 Mock 모드
  if (USE_MOCK) {
    return getMockMemberOrders(memberId);
  }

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
  // 🧪 Mock 모드
  if (USE_MOCK) {
    return getMockShipment(trackingNumber);
  }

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
    // ✅ 버그 5: null 값 처리
    const status = order.status || '배송 정보 준비 중';
    const carrier = order.carrier || '미정';
    const tracking = order.trackingNumber || '미배정';
    
    let message = `📦 배송 상태: ${status}\n`;
    if (order.carrier) message += `택배사: ${carrier}\n`;
    if (order.trackingNumber) message += `송장번호: ${tracking}\n`;
    if (order.trackingUrl) message += `배송 추적: ${order.trackingUrl}\n`;
    
    return message;
  }
  
  // 여러 주문이면 리스트 형식
  let message = `총 ${filteredOrders.length}개의 배송 정보를 찾았습니다:\n\n`;
  
  filteredOrders.forEach((order, index) => {
    // ✅ 버그 5: null 값 처리
    const status = order.status || '배송 정보 준비 중';
    const carrier = order.carrier || '미정';
    const tracking = order.trackingNumber || '미배정';
    
    // 배송 정보가 전혀 없는 경우
    if (!order.status && !order.trackingNumber) {
      message += `${index + 1}. 주문번호: ${order.orderId}\n   상태: 배송 준비 중입니다.\n\n`;
      return;
    }
    
    message += `${index + 1}. 주문번호: ${order.orderId}\n`;
    message += `   상태: ${status}\n`;
    if (order.carrier) message += `   택배사: ${carrier}\n`;
    if (order.trackingNumber) message += `   송장번호: ${tracking}\n`;
    if (order.trackingUrl) {
      message += `   추적: ${order.trackingUrl}\n`;
    }
    message += '\n';
  });
  
  return message;
}

// ============================================
// 🧪 Mock 데이터 (Excel → JSON 변환 데이터 사용)
// ============================================

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// ES Module에서 __dirname 대체
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// JSON 파일 경로 (server/data/owner/)
const DATA_DIR = path.join(__dirname, '../../data/owner');
const PRODUCTS_JSON = path.join(DATA_DIR, 'products.json');
const ORDERS_JSON = path.join(DATA_DIR, 'orders.json');
const SHIPMENTS_JSON = path.join(DATA_DIR, 'shipments.json');
const MEMBERS_JSON = path.join(DATA_DIR, 'members.json');

/**
 * JSON 파일 로드 (파일이 없으면 null 반환)
 */
function loadJsonFile<T>(filePath: string): T[] | null {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as T[];
  } catch (error) {
    console.warn(`[Owner Mock] JSON 파일 로드 실패: ${filePath}`, error);
    return null;
  }
}

/**
 * Mock 상품 정보 (Excel → JSON 데이터 사용)
 */
function getMockProduct(productId: string): ProductInfo {
  // Excel에서 변환된 JSON 파일 로드
  const productsData = loadJsonFile<any>(PRODUCTS_JSON);
  
  if (productsData) {
    // Excel 데이터에서 찾기
    const product = productsData.find((p: any) => p['상품ID'] === productId);
    if (product) {
      return {
        productId: product['상품ID'],
        category: product['카테고리'] || '',
        name: product['상품명'] || '',
        brand: product['브랜드'] || '',
        originalPrice: product['정가(원)'] || 0,
        salePrice: product['판매가(원)'] || 0,
        discountRate: product['할인율(%)'] || 0,
        stock: product['재고수량'] || 0,
        status: product['상품상태'] || '',
        registeredAt: product['등록일'] || '',
        updatedAt: product['최종수정일'] || '',
        description: product['상품설명'] || '',
        imageUrl: product['대표이미지URL'] || '',
        rating: product['평점'] || 0,
        reviewCount: product['리뷰수'] || 0,
        salesCount: product['판매수'] || 0,
      };
    }
  }
  
  // JSON 파일이 없거나 데이터를 찾지 못한 경우 기본 Mock 데이터 사용
  const fallbackProducts: Record<string, ProductInfo> = {
    'PRD-0001': {
      productId: 'PRD-0001',
      category: '의류',
      name: '기본 반팔 티셔츠',
      brand: '브랜드A',
      originalPrice: 30000,
      salePrice: 24000,
      discountRate: 20,
      stock: 50,
      status: '판매중',
      registeredAt: '2024-01-15',
      updatedAt: '2024-02-10',
      description: '편안한 착용감의 기본 반팔 티셔츠입니다.',
      imageUrl: 'https://example.com/product1.jpg',
      rating: 4.5,
      reviewCount: 128,
      salesCount: 523,
    },
  };
  
  const product = fallbackProducts[productId];
  if (!product) {
    throw new Error('상품을 찾을 수 없습니다.');
  }
  return product;
}

/**
 * Mock 회원 주문 정보 (Excel → JSON 데이터 사용)
 */
function getMockMemberOrders(memberId: string): OrderTrackingInfo[] {
  // Excel에서 변환된 JSON 파일 로드
  const ordersData = loadJsonFile<any>(ORDERS_JSON);
  
  if (ordersData) {
    // Excel 데이터에서 회원ID로 필터링
    const memberOrders = ordersData.filter(
      (order: any) => order['회원ID'] === memberId
    );
    
    if (memberOrders.length > 0) {
      return memberOrders.map((order: any) => ({
        orderId: order['주문ID'] || '',
        trackingNumber: order['송장번호'] || '',
        carrier: order['택배사'] || '',
        status: order['배송상태'] || '',
        trackingUrl: order['배송추적URL'] || '',
      }));
    }
  }
  
  // JSON 파일이 없거나 데이터를 찾지 못한 경우 기본 Mock 데이터 사용
  return [
    {
      orderId: 'ORD-2024-001',
      trackingNumber: '1234567890',
      carrier: 'CJ대한통운',
      status: '배송중',
      trackingUrl: 'https://www.cjlogistics.com/tracking?trackingNumber=1234567890',
    },
  ];
}

/**
 * Mock 배송 정보 (Excel → JSON 데이터 사용)
 */
function getMockShipment(trackingNumber: string): ShipmentInfo {
  // Excel에서 변환된 JSON 파일 로드
  const shipmentsData = loadJsonFile<any>(SHIPMENTS_JSON);
  
  if (shipmentsData) {
    // Excel 데이터에서 송장번호로 찾기
    const shipment = shipmentsData.find(
      (s: any) => s['송장번호'] === trackingNumber
    );
    
    if (shipment) {
      return {
        shipmentId: shipment['배송ID'] || '',
        orderId: shipment['주문ID'] || '',
        carrier: shipment['택배사'] || '',
        trackingNumber: shipment['송장번호'] || '',
        status: shipment['배송상태'] || '',
        shippedAt: shipment['발송일'] || '',
        expectedArrivalAt: shipment['예상도착일'] || '',
        actualArrivalAt: shipment['실제도착일'] || '',
        recipient: shipment['수령인'] || '',
        recipientPhone: shipment['수령인연락처'] || '',
        address: shipment['배송주소'] || '',
        memo: shipment['배송메모'] || '',
        trackingUrl: shipment['배송추적URL'] || '',
      };
    }
  }
  
  // JSON 파일이 없거나 데이터를 찾지 못한 경우 기본 Mock 데이터 사용
  const fallbackShipments: Record<string, ShipmentInfo> = {
    '1234567890': {
      shipmentId: 'SHIP-001',
      orderId: 'ORD-2024-001',
      carrier: 'CJ대한통운',
      trackingNumber: '1234567890',
      status: '배송중',
      shippedAt: '2024-02-14',
      expectedArrivalAt: '2024-02-18',
      actualArrivalAt: '',
      recipient: '홍길동',
      recipientPhone: '010-1234-5678',
      address: '서울시 강남구 테헤란로 123',
      memo: '문 앞에 놓아주세요',
      trackingUrl: 'https://www.cjlogistics.com/tracking?trackingNumber=1234567890',
    },
  };
  
  const shipment = fallbackShipments[trackingNumber];
  if (!shipment) {
    throw new Error('배송정보를 찾을 수 없습니다.');
  }
  return shipment;
}