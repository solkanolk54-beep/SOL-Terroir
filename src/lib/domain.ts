export type UserRole = 'FARMER' | 'MERCHANT' | 'CONSUMER' | 'DRIVER' | 'ADMIN';
export type OrderType = 'B2B' | 'B2C';
export type DeliverySlot = 'MORNING_06_09' | 'IMMEDIATE';
export type OrderStatus = 'CREATED' | 'CONFIRMED' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED';
export type ProductCategory = 'زيوت وزيتون' | 'خضر موسمية' | 'حبوب وسميد' | 'فواكه جبلية' | 'أعلاف وعسل';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MilaZone {
  id: string;
  daira: string;
  commune: string;
  hubPoint: GeoPoint;
  terrainNote: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  phone: string;
  role: UserRole;
  daira: string;
  commune: string;
  isVerified: boolean;
  businessName?: string;
  businessType?: string;
  taxOrFarmerCard?: string;
  rating: number;
  /** Exact location is stored securely and masked on public endpoints */
  privateLocation: GeoPoint;
}

export interface Product {
  id: string;
  producerId: string;
  producerName: string;
  farmName: string;
  daira: string;
  commune: string;
  category: ProductCategory;
  nameAr: string;
  unit: string;
  priceB2b: number;
  priceB2c: number;
  minOrderB2b: number;
  availableQty: number;
  harvestDate: string;
  isPreorder: boolean;
  status: 'ACTIVE' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  imageUrl?: string;
  approxDistanceKm: number;
  updatedAt: string;
}

export interface PublicProductView extends Product {
  /** Notice: No exact farm coordinates exposed in public catalog */
  coordinatesMasked: true;
}

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productNameAr: string;
  producerId: string;
  producerName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  itemStatus: 'PENDING' | 'HARVESTED' | 'LOADED';
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  buyerRole: UserRole;
  daira: string;
  commune: string;
  orderType: OrderType;
  deliverySlot: DeliverySlot;
  scheduledDate: string;
  subtotal: number;
  deliveryFee: number;
  platformCommission: number;
  totalAmount: number;
  paymentMethod: 'COD_CASH' | 'CIB_EDAHABIA' | 'B2B_INVOICE_15D';
  status: OrderStatus;
  /** Exact delivery coordinates are masked unless requested by assigned driver/admin */
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryQrToken: string;
  deliveredAt?: string;
  deliveredByDriverId?: string;
  items: OrderItem[];
  createdAt: string;
}

export interface RouteStop {
  sequence: number;
  stopType: 'HUB_DEPOT' | 'PICKUP_FARMER' | 'DROPOFF_BUYER';
  entityId: string;
  label: string;
  commune: string;
  lat: number;
  lng: number;
  legDistanceKm: number;
  effectiveKm: number;
  orderNumbers: string[];
  itemsSummary: string;
}

export interface BatchRouteResult {
  zoneHub: string;
  deliverySlot: DeliverySlot;
  stops: RouteStop[];
  totalRawKm: number;
  totalEffectiveKm: number;
  estimatedMinutes: number;
  totalOrdersCount: number;
  totalDriverEarningDzd: number;
}

export interface DailyHarvestCard {
  producerId: string;
  producerName: string;
  productId: string;
  productNameAr: string;
  unit: string;
  totalQtyRequired: number;
  ordersCount: number;
  orderNumbers: string[];
  scheduledDate: string;
}

export interface AuditLogEntry {
  id: string;
  action:
    | 'PRICE_UPDATE'
    | 'STOCK_UPDATE'
    | 'ORDER_CREATED'
    | 'ORDER_CANCELLED'
    | 'QR_CONFIRMED'
    | 'WHATSAPP_CONFIRMED'
    | 'OFFLINE_SYNC';
  actorId: string;
  actorRole: UserRole;
  actorName: string;
  targetId: string;
  details: string;
  ipAddress: string;
  timestamp: string;
}

export interface OfflineSyncItem {
  id: string;
  idempotencyKey: string;
  actionType: 'CREATE_PRODUCT' | 'UPDATE_STOCK' | 'CREATE_ORDER';
  summary: string;
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'PENDING' | 'SYNCED' | 'FAILED';
}

export const MILA_ZONES: MilaZone[] = [
  {
    id: 'hub-mila',
    daira: 'ميلة المركز',
    commune: 'ميلة',
    hubPoint: { lat: 36.4503, lng: 6.2644 },
    terrainNote: 'مركز التجميع الشمالي · طرق جبلية معبدة',
  },
  {
    id: 'hub-ferdjioua',
    daira: 'فرجيوة',
    commune: 'فرجيوة',
    hubPoint: { lat: 36.4089, lng: 5.9447 },
    terrainNote: 'القطاع الغربي الجبلي · بساتين الزيتون والتين',
  },
  {
    id: 'hub-chelghoum',
    daira: 'شلغوم العيد',
    commune: 'شلغوم العيد',
    hubPoint: { lat: 36.1636, lng: 6.1667 },
    terrainNote: 'السهل الجنوبي · محور الحبوب والمطاعم الكبرى',
  },
  {
    id: 'hub-tadjenanet',
    daira: 'تاجنانت',
    commune: 'تاجنانت',
    hubPoint: { lat: 36.1153, lng: 5.9869 },
    terrainNote: 'السوق الجهوية للخضر والحبوب',
  },
  {
    id: 'hub-oued-endja',
    daira: 'وادي النجاء',
    commune: 'وادي النجاء',
    hubPoint: { lat: 36.4189, lng: 6.0853 },
    terrainNote: 'ضفاف سد بني هارون · زراعات مسقية',
  },
  {
    id: 'hub-teleghma',
    daira: 'التلاغمة',
    commune: 'التلاغمة',
    hubPoint: { lat: 36.1167, lng: 6.3667 },
    terrainNote: 'بوابة الشرق الفلاحية نحو قسنطينة',
  },
];

export const TERRAIN_FACTOR = 1.25;
export const B2B_COMMISSION_RATE = 0.05;
export const B2C_COMMISSION_RATE = 0.06;

/** Haversine great-circle distance in kilometers */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((R * c).toFixed(2));
}

/**
 * Computes delivery fee using actual distance multiplied by Mila rural/mountain
 * terrain factor (1.25), rounded to the nearest 10 DZD.
 */
export function calculateDeliveryFeeDzd(distanceKm: number, slot: DeliverySlot): number {
  const effectiveKm = Math.max(1, distanceKm) * TERRAIN_FACTOR;
  const baseFee = slot === 'IMMEDIATE' ? 160 : 110;
  const perKmRate = slot === 'IMMEDIATE' ? 32 : 24;
  const raw = baseFee + effectiveKm * perKmRate;
  const rounded = Math.round(raw / 10) * 10;
  return Math.max(150, rounded);
}

/**
 * Computes order subtotal, platform commission (5% B2B / 6% B2C),
 * terrain-adjusted delivery fee, and grand total.
 */
export function calculateOrderPricing(params: {
  subtotal: number;
  orderType: OrderType;
  distanceKm: number;
  deliverySlot: DeliverySlot;
}): {
  subtotal: number;
  commissionRate: number;
  platformCommission: number;
  deliveryFee: number;
  totalAmount: number;
} {
  const { subtotal, orderType, distanceKm, deliverySlot } = params;
  const commissionRate = orderType === 'B2B' ? B2B_COMMISSION_RATE : B2C_COMMISSION_RATE;
  const platformCommission = Math.round(subtotal * commissionRate);
  const deliveryFee = subtotal > 0 ? calculateDeliveryFeeDzd(distanceKm, deliverySlot) : 0;
  const totalAmount = subtotal + deliveryFee;

  return {
    subtotal,
    commissionRate,
    platformCommission,
    deliveryFee,
    totalAmount,
  };
}

export class InsufficientStockError extends Error {
  constructor(
    public readonly productId: string,
    public readonly productNameAr: string,
    public readonly availableQty: number,
    public readonly requestedQty: number
  ) {
    super(
      `المخزون غير كافٍ للمنتج "${productNameAr}": المتاح ${availableQty}، المطلوب ${requestedQty}`
    );
    this.name = 'InsufficientStockError';
  }
}

export class MinimumOrderError extends Error {
  constructor(
    public readonly productNameAr: string,
    public readonly minOrderB2b: number,
    public readonly requestedQty: number
  ) {
    super(
      `الحد الأدنى لطلب الجملة (B2B) لـ "${productNameAr}" هو ${minOrderB2b} (المطلوب: ${requestedQty})`
    );
    this.name = 'MinimumOrderError';
  }
}

/**
 * Atomic concurrency-safe stock reservation simulating PostgreSQL SELECT ... FOR UPDATE.
 * Validates all line items before mutating any inventory count.
 */
export function reserveInventoryAtomic(
  products: Product[],
  requestedItems: OrderItemInput[],
  orderType: OrderType
): {
  updatedProducts: Product[];
  resolvedItems: Array<{ product: Product; quantity: number; unitPrice: number }>;
} {
  if (requestedItems.length === 0) {
    throw new Error('لا يمكن إنشاء طلب فارغ بدون منتجات.');
  }

  const productMap = new Map(products.map((p) => [p.id, { ...p }]));
  const aggregatedQty = new Map<string, number>();

  for (const item of requestedItems) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error('يجب أن تكون الكمية المطلوبة أكبر من الصفر.');
    }
    aggregatedQty.set(item.productId, (aggregatedQty.get(item.productId) ?? 0) + item.quantity);
  }

  const resolvedItems: Array<{ product: Product; quantity: number; unitPrice: number }> = [];

  // Phase 1: Validate & lock all rows (no mutations yet)
  for (const [productId, totalQty] of aggregatedQty.entries()) {
    const product = productMap.get(productId);
    if (!product) {
      throw new Error(`المنتج غير موجود: ${productId}`);
    }
    if (orderType === 'B2B' && totalQty < product.minOrderB2b) {
      throw new MinimumOrderError(product.nameAr, product.minOrderB2b, totalQty);
    }
    if (product.availableQty < totalQty) {
      throw new InsufficientStockError(
        product.id,
        product.nameAr,
        product.availableQty,
        totalQty
      );
    }
    const unitPrice = orderType === 'B2B' ? product.priceB2b : product.priceB2c;
    resolvedItems.push({ product, quantity: totalQty, unitPrice });
  }

  // Phase 2: Commit atomic deduction
  const nowIso = new Date().toISOString();
  for (const { product, quantity } of resolvedItems) {
    const nextQty = Number((product.availableQty - quantity).toFixed(2));
    const nextStatus: Product['status'] =
      nextQty <= 0 ? 'OUT_OF_STOCK' : nextQty <= 15 ? 'LOW_STOCK' : 'ACTIVE';
    productMap.set(product.id, {
      ...product,
      availableQty: nextQty,
      status: nextStatus,
      updatedAt: nowIso,
    });
  }

  return {
    updatedProducts: products.map((p) => productMap.get(p.id) ?? p),
    resolvedItems,
  };
}

/**
 * Aggregates tomorrow's / scheduled morning harvest quantities per farmer & product
 * for GET /api/v1/orders/producer/{id}/daily-harvest.
 */
export function aggregateDailyHarvest(
  orders: Order[],
  scheduledDate: string,
  producerId?: string
): DailyHarvestCard[] {
  const buckets = new Map<string, DailyHarvestCard>();

  for (const order of orders) {
    if (order.status === 'CANCELLED' || order.status === 'DELIVERED') continue;
    if (order.scheduledDate !== scheduledDate) continue;

    for (const item of order.items) {
      if (producerId && item.producerId !== producerId) continue;
      const key = `${item.producerId}::${item.productId}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.totalQtyRequired = Number((existing.totalQtyRequired + item.quantity).toFixed(2));
        if (!existing.orderNumbers.includes(order.orderNumber)) {
          existing.orderNumbers.push(order.orderNumber);
          existing.ordersCount += 1;
        }
      } else {
        buckets.set(key, {
          producerId: item.producerId,
          producerName: item.producerName,
          productId: item.productId,
          productNameAr: item.productNameAr,
          unit: item.unit,
          totalQtyRequired: item.quantity,
          ordersCount: 1,
          orderNumbers: [order.orderNumber],
          scheduledDate,
        });
      }
    }
  }

  return Array.from(buckets.values()).sort((a, b) => b.totalQtyRequired - a.totalQtyRequired);
}

/**
 * Nearest-Neighbor GIS batch routing:
 * Starts at zone hub -> visits all PICKUP_FARMER points via Nearest Neighbor ->
 * visits all DROPOFF_BUYER points via Nearest Neighbor.
 */
export function buildNearestNeighborBatchRoute(params: {
  zoneHub: string;
  deliverySlot: DeliverySlot;
  orders: Order[];
  users: UserProfile[];
}): BatchRouteResult {
  const { zoneHub, deliverySlot, orders, users } = params;
  const zone = MILA_ZONES.find((z) => z.daira === zoneHub) ?? MILA_ZONES[0];
  const userMap = new Map(users.map((u) => [u.id, u]));

  const activeOrders = orders.filter(
    (o) =>
      o.daira === zone.daira &&
      o.deliverySlot === deliverySlot &&
      (o.status === 'CREATED' || o.status === 'CONFIRMED' || o.status === 'PICKED_UP')
  );

  const stops: RouteStop[] = [
    {
      sequence: 1,
      stopType: 'HUB_DEPOT',
      entityId: zone.id,
      label: `نقطة انطلاق ${zone.daira}`,
      commune: zone.commune,
      lat: zone.hubPoint.lat,
      lng: zone.hubPoint.lng,
      legDistanceKm: 0,
      effectiveKm: 0,
      orderNumbers: [],
      itemsSummary: 'فحص الشاحنة المبردة ومسح قائمة التحميل',
    },
  ];

  if (activeOrders.length === 0) {
    return {
      zoneHub: zone.daira,
      deliverySlot,
      stops,
      totalRawKm: 0,
      totalEffectiveKm: 0,
      estimatedMinutes: 0,
      totalOrdersCount: 0,
      totalDriverEarningDzd: 0,
    };
  }

  // Collect unique farmer pickup points
  interface CandidateStop {
    entityId: string;
    label: string;
    commune: string;
    lat: number;
    lng: number;
    orderNumbers: string[];
    itemsSummary: string;
  }

  const farmerStopsMap = new Map<string, CandidateStop>();
  for (const order of activeOrders) {
    for (const item of order.items) {
      const farmer = userMap.get(item.producerId);
      const loc = farmer?.privateLocation ?? zone.hubPoint;
      const existing = farmerStopsMap.get(item.producerId);
      const itemLabel = `${item.productNameAr} (${item.quantity} ${item.unit})`;
      if (existing) {
        if (!existing.orderNumbers.includes(order.orderNumber)) {
          existing.orderNumbers.push(order.orderNumber);
        }
        existing.itemsSummary = `${existing.itemsSummary} · ${itemLabel}`;
      } else {
        farmerStopsMap.set(item.producerId, {
          entityId: item.producerId,
          label: farmer?.businessName ?? item.producerName,
          commune: farmer?.commune ?? zone.commune,
          lat: loc.lat,
          lng: loc.lng,
          orderNumbers: [order.orderNumber],
          itemsSummary: itemLabel,
        });
      }
    }
  }

  let currentPoint: GeoPoint = { ...zone.hubPoint };
  let totalRawKm = 0;
  let seq = 2;

  const remainingFarmers = Array.from(farmerStopsMap.values());
  while (remainingFarmers.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remainingFarmers.length; i++) {
      const d = haversineKm(currentPoint, remainingFarmers[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const chosen = remainingFarmers.splice(bestIdx, 1)[0];
    totalRawKm += bestDist;
    stops.push({
      sequence: seq++,
      stopType: 'PICKUP_FARMER',
      entityId: chosen.entityId,
      label: chosen.label,
      commune: chosen.commune,
      lat: chosen.lat,
      lng: chosen.lng,
      legDistanceKm: bestDist,
      effectiveKm: Number((bestDist * TERRAIN_FACTOR).toFixed(2)),
      orderNumbers: chosen.orderNumbers,
      itemsSummary: chosen.itemsSummary,
    });
    currentPoint = { lat: chosen.lat, lng: chosen.lng };
  }

  // Visit all buyer dropoff stops in Nearest-Neighbor order
  const remainingDropoffs: CandidateStop[] = activeOrders.map((order) => {
    const buyer = userMap.get(order.buyerId);
    const lat = order.deliveryLat ?? buyer?.privateLocation.lat ?? zone.hubPoint.lat;
    const lng = order.deliveryLng ?? buyer?.privateLocation.lng ?? zone.hubPoint.lng;
    return {
      entityId: order.id,
      label: buyer?.businessName ?? order.buyerName,
      commune: order.commune,
      lat,
      lng,
      orderNumbers: [order.orderNumber],
      itemsSummary: `${order.items.length} أصناف · ${order.totalAmount.toLocaleString('en-US')} DZD`,
    };
  });

  while (remainingDropoffs.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remainingDropoffs.length; i++) {
      const d = haversineKm(currentPoint, remainingDropoffs[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const chosen = remainingDropoffs.splice(bestIdx, 1)[0];
    totalRawKm += bestDist;
    stops.push({
      sequence: seq++,
      stopType: 'DROPOFF_BUYER',
      entityId: chosen.entityId,
      label: chosen.label,
      commune: chosen.commune,
      lat: chosen.lat,
      lng: chosen.lng,
      legDistanceKm: bestDist,
      effectiveKm: Number((bestDist * TERRAIN_FACTOR).toFixed(2)),
      orderNumbers: chosen.orderNumbers,
      itemsSummary: chosen.itemsSummary,
    });
    currentPoint = { lat: chosen.lat, lng: chosen.lng };
  }

  const roundedRaw = Number(totalRawKm.toFixed(2));
  const totalEffectiveKm = Number((roundedRaw * TERRAIN_FACTOR).toFixed(2));
  const estimatedMinutes = Math.round((totalEffectiveKm / 34) * 60 + stops.length * 6);
  const totalDriverEarningDzd = activeOrders.reduce(
    (sum, o) => sum + Math.round(o.deliveryFee * 0.8),
    0
  );

  return {
    zoneHub: zone.daira,
    deliverySlot,
    stops,
    totalRawKm: roundedRaw,
    totalEffectiveKm,
    estimatedMinutes,
    totalOrdersCount: activeOrders.length,
    totalDriverEarningDzd,
  };
}

/**
 * Strips exact producer coordinates from public catalog listings to preserve GIS privacy.
 */
export function sanitizeProductsForPublic(products: Product[]): PublicProductView[] {
  return products.map((p) => ({
    ...p,
    coordinatesMasked: true,
  }));
}

/**
 * Enforces RBAC and token verification for QR delivery handshake.
 */
export function verifyQrHandshake(params: {
  actorRole: UserRole;
  order: Order;
  submittedToken: string;
}): { ok: true } | { ok: false; reason: string; code: number } {
  const { actorRole, order, submittedToken } = params;
  if (actorRole !== 'DRIVER' && actorRole !== 'ADMIN') {
    return {
      ok: false,
      reason: 'غير مصرح: تأكيد رمز QR متاح حصراً للموصّل المكلّف (DRIVER).',
      code: 403,
    };
  }
  if (order.status === 'DELIVERED') {
    return { ok: false, reason: 'هذا الطلب مُسلّم مسبقاً.', code: 409 };
  }
  if (order.status === 'CANCELLED') {
    return { ok: false, reason: 'لا يمكن تسليم طلب ملغى.', code: 409 };
  }
  if (submittedToken.trim() !== order.deliveryQrToken) {
    return {
      ok: false,
      reason: 'رمز QR غير مطابق لهذا الطلب — تم تسجيل محاولة تحقق فاشلة.',
      code: 400,
    };
  }
  return { ok: true };
}

export const WHATSAPP_ORDER_PHONE_LOCAL = '0558327813';
export const WHATSAPP_ORDER_PHONE_E164 = '213558327813';

export interface WhatsAppCartItemInput {
  nameAr: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

/**
 * Builds a WhatsApp wa.me deep link for receiving a new cart order
 * on the official SOL Terroir Algeria WhatsApp line (0558327813).
 */
export function buildWhatsAppCartOrderUrl(params: {
  buyerName?: string;
  orderType: OrderType;
  daira: string;
  deliverySlot: DeliverySlot;
  paymentMethod: Order['paymentMethod'];
  items: WhatsAppCartItemInput[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
}): string {
  const slotLabel =
    params.deliverySlot === 'MORNING_06_09'
      ? 'توصيل الفجر المجمع (06:00 – 09:00)'
      : 'توصيل مباشر فوري';
  const typeLabel = params.orderType === 'B2B' ? 'جملة (B2B)' : 'تجزئة (B2C)';

  const itemLines = params.items.map(
    (item) =>
      `• ${item.nameAr}: ${item.quantity} ${item.unit} × ${item.unitPrice.toLocaleString('en-US')} DZD = ${Math.round(
        item.unitPrice * item.quantity
      ).toLocaleString('en-US')} DZD`
  );

  const lines = [
    'السلام عليكم — طلبية جديدة عبر منصة SOL Terroir (ولاية ميلة)',
    params.buyerName ? `العميل: ${params.buyerName}` : '',
    `النوع: ${typeLabel}`,
    `دائرة التسليم: ${params.daira}`,
    `فترة التوصيل: ${slotLabel}`,
    '--- المحاصيل المطلوبة ---',
    ...itemLines,
    `المجموع الفرعي: ${params.subtotal.toLocaleString('en-US')} DZD`,
    `رسوم التوصيل: ${params.deliveryFee.toLocaleString('en-US')} DZD`,
    `الإجمالي المستحق: ${params.totalAmount.toLocaleString('en-US')} DZD`,
    `يرجى تأكيد استلام الطلبية عبر واتساب (${WHATSAPP_ORDER_PHONE_LOCAL}).`,
  ].filter(Boolean);

  return `https://wa.me/${WHATSAPP_ORDER_PHONE_E164}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Builds a WhatsApp wa.me deep link to receive or confirm an existing order
 * with order number, itemized products, DZD total, and QR verification token.
 */
export function buildWhatsAppOrderConfirmUrl(
  order: Order,
  mode: 'RECEIVE' | 'CONFIRM' = 'CONFIRM'
): string {
  const header =
    mode === 'RECEIVE'
      ? 'استلام طلبية جديدة — SOL Terroir (ولاية ميلة)'
      : 'تأكيد طلبية عبر واتساب — SOL Terroir (ولاية ميلة)';

  const slotLabel =
    order.deliverySlot === 'MORNING_06_09'
      ? 'توصيل الفجر المجمع (06:00 – 09:00)'
      : 'توصيل مباشر فوري';

  const itemLines = order.items.map(
    (item) =>
      `• ${item.productNameAr}: ${item.quantity} ${item.unit} (${item.lineTotal.toLocaleString('en-US')} DZD)`
  );

  const lines = [
    header,
    `رقم الطلب: ${order.orderNumber}`,
    `العميل: ${order.buyerName}`,
    `الدائرة: ${order.daira} · ${order.orderType}`,
    `فترة التوصيل: ${slotLabel}`,
    ...(itemLines.length > 0 ? ['--- التفاصيل ---', ...itemLines] : []),
    `الإجمالي المستحق: ${order.totalAmount.toLocaleString('en-US')} DZD`,
    `رمز التسليم QR: ${order.deliveryQrToken}`,
    `للتنسيق والتأكيد: ${WHATSAPP_ORDER_PHONE_LOCAL}`,
  ];

  return `https://wa.me/${WHATSAPP_ORDER_PHONE_E164}?text=${encodeURIComponent(lines.join('\n'))}`;
}
