import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateDailyHarvest,
  buildNearestNeighborBatchRoute,
  buildWhatsAppCartOrderUrl,
  buildWhatsAppOrderConfirmUrl,
  calculateDeliveryFeeDzd,
  calculateOrderPricing,
  haversineKm,
  InsufficientStockError,
  MinimumOrderError,
  reserveInventoryAtomic,
  verifyQrHandshake,
  WHATSAPP_ORDER_PHONE_E164,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type Order,
  type Product,
  type UserProfile,
} from './domain';

const sampleProducts: Product[] = [
  {
    id: 'prod-1',
    producerId: 'u-farmer-1',
    producerName: 'عمار بوزيد',
    farmName: 'معصرة جبال فرجيوة',
    daira: 'فرجيوة',
    commune: 'فرجيوة',
    category: 'زيوت وزيتون',
    nameAr: 'زيت زيتون بكر ممتاز',
    unit: 'لتر',
    priceB2b: 920,
    priceB2c: 1050,
    minOrderB2b: 10,
    availableQty: 50,
    harvestDate: '2026-12-09',
    isPreorder: false,
    status: 'ACTIVE',
    approxDistanceKm: 14.2,
    updatedAt: '2026-12-10T06:00:00Z',
  },
  {
    id: 'prod-2',
    producerId: 'u-farmer-2',
    producerName: 'سعيد لطرش',
    farmName: 'مزرعة وادي النجاء',
    daira: 'وادي النجاء',
    commune: 'وادي النجاء',
    category: 'خضر موسمية',
    nameAr: 'طماطم حقلية طازجة',
    unit: 'كغ',
    priceB2b: 110,
    priceB2c: 145,
    minOrderB2b: 20,
    availableQty: 12,
    harvestDate: '2026-12-10',
    isPreorder: false,
    status: 'LOW_STOCK',
    approxDistanceKm: 8.5,
    updatedAt: '2026-12-10T06:00:00Z',
  },
];

test('B2B commission is 5% and B2C commission is 6% with nearest 10 DZD terrain delivery fee', () => {
  const b2b = calculateOrderPricing({
    subtotal: 20000,
    orderType: 'B2B',
    distanceKm: 12,
    deliverySlot: 'MORNING_06_09',
  });
  assert.equal(b2b.commissionRate, 0.05);
  assert.equal(b2b.platformCommission, 1000);
  assert.equal(b2b.deliveryFee % 10, 0);
  assert.equal(b2b.totalAmount, b2b.subtotal + b2b.deliveryFee);

  const b2c = calculateOrderPricing({
    subtotal: 5000,
    orderType: 'B2C',
    distanceKm: 12,
    deliverySlot: 'IMMEDIATE',
  });
  assert.equal(b2c.commissionRate, 0.06);
  assert.equal(b2c.platformCommission, 300);
  assert.ok(calculateDeliveryFeeDzd(12, 'IMMEDIATE') > calculateDeliveryFeeDzd(12, 'MORNING_06_09'));
});

test('reserveInventoryAtomic prevents overselling and rolls back atomically on failure', () => {
  assert.throws(
    () =>
      reserveInventoryAtomic(
        sampleProducts,
        [
          { productId: 'prod-1', quantity: 10 },
          { productId: 'prod-2', quantity: 25 }, // exceeds availableQty 12
        ],
        'B2B'
      ),
    InsufficientStockError
  );

  // Also enforces B2B min order
  assert.throws(
    () =>
      reserveInventoryAtomic(
        sampleProducts,
        [{ productId: 'prod-1', quantity: 4 }],
        'B2B'
      ),
    MinimumOrderError
  );

  // Valid B2C order deducts stock cleanly
  const res = reserveInventoryAtomic(
    sampleProducts,
    [{ productId: 'prod-2', quantity: 5 }],
    'B2C'
  );
  const updatedProd2 = res.updatedProducts.find((p) => p.id === 'prod-2');
  assert.equal(updatedProd2?.availableQty, 7);
});

test('aggregateDailyHarvest groups next-day harvest totals per producer and product', () => {
  const orders: Order[] = [
    {
      id: 'o-1',
      orderNumber: 'MLA-1001',
      buyerId: 'b-1',
      buyerName: 'مطعم النخيل',
      buyerRole: 'MERCHANT',
      daira: 'فرجيوة',
      commune: 'فرجيوة',
      orderType: 'B2B',
      deliverySlot: 'MORNING_06_09',
      scheduledDate: '2026-12-11',
      subtotal: 9200,
      deliveryFee: 320,
      platformCommission: 460,
      totalAmount: 9520,
      paymentMethod: 'B2B_INVOICE_15D',
      status: 'CONFIRMED',
      deliveryQrToken: 'SOL-QR-1001',
      createdAt: '2026-12-10T10:00:00Z',
      items: [
        {
          id: 'oi-1',
          orderId: 'o-1',
          productId: 'prod-1',
          productNameAr: 'زيت زيتون بكر ممتاز',
          producerId: 'u-farmer-1',
          producerName: 'عمار بوزيد',
          unit: 'لتر',
          quantity: 10,
          unitPrice: 920,
          lineTotal: 9200,
          itemStatus: 'PENDING',
        },
      ],
    },
    {
      id: 'o-2',
      orderNumber: 'MLA-1002',
      buyerId: 'b-2',
      buyerName: 'مطعم القصبة',
      buyerRole: 'MERCHANT',
      daira: 'فرجيوة',
      commune: 'فرجيوة',
      orderType: 'B2B',
      deliverySlot: 'MORNING_06_09',
      scheduledDate: '2026-12-11',
      subtotal: 13800,
      deliveryFee: 340,
      platformCommission: 690,
      totalAmount: 14140,
      paymentMethod: 'COD_CASH',
      status: 'CREATED',
      deliveryQrToken: 'SOL-QR-1002',
      createdAt: '2026-12-10T11:00:00Z',
      items: [
        {
          id: 'oi-2',
          orderId: 'o-2',
          productId: 'prod-1',
          productNameAr: 'زيت زيتون بكر ممتاز',
          producerId: 'u-farmer-1',
          producerName: 'عمار بوزيد',
          unit: 'لتر',
          quantity: 15,
          unitPrice: 920,
          lineTotal: 13800,
          itemStatus: 'PENDING',
        },
      ],
    },
  ];

  const cards = aggregateDailyHarvest(orders, '2026-12-11', 'u-farmer-1');
  assert.equal(cards.length, 1);
  assert.equal(cards[0].totalQtyRequired, 25);
  assert.equal(cards[0].ordersCount, 2);
});

test('buildNearestNeighborBatchRoute orders PICKUP_FARMER before DROPOFF_BUYER using nearest neighbor', () => {
  const users: UserProfile[] = [
    {
      id: 'u-farmer-1',
      fullName: 'عمار بوزيد',
      phone: '0661000001',
      role: 'FARMER',
      daira: 'فرجيوة',
      commune: 'فرجيوة',
      isVerified: true,
      businessName: 'معصرة فرجيوة',
      rating: 4.9,
      privateLocation: { lat: 36.415, lng: 5.955 },
    },
    {
      id: 'u-farmer-near',
      fullName: 'حكيم زغدود',
      phone: '0661000002',
      role: 'FARMER',
      daira: 'فرجيوة',
      commune: 'بني قشة',
      isVerified: true,
      businessName: 'مزرعة بني قشة',
      rating: 4.8,
      privateLocation: { lat: 36.4095, lng: 5.946 }, // closer to hub (36.4089, 5.9447)
    },
    {
      id: 'b-1',
      fullName: 'مطعم النخيل',
      phone: '0550000001',
      role: 'MERCHANT',
      daira: 'فرجيوة',
      commune: 'فرجيوة',
      isVerified: true,
      businessName: 'مطعم النخيل',
      rating: 4.7,
      privateLocation: { lat: 36.404, lng: 5.941 },
    },
  ];

  const orders: Order[] = [
    {
      id: 'o-1',
      orderNumber: 'MLA-2001',
      buyerId: 'b-1',
      buyerName: 'مطعم النخيل',
      buyerRole: 'MERCHANT',
      daira: 'فرجيوة',
      commune: 'فرجيوة',
      orderType: 'B2B',
      deliverySlot: 'MORNING_06_09',
      scheduledDate: '2026-12-11',
      subtotal: 12000,
      deliveryFee: 300,
      platformCommission: 600,
      totalAmount: 12300,
      paymentMethod: 'COD_CASH',
      status: 'CONFIRMED',
      deliveryLat: 36.404,
      deliveryLng: 5.941,
      deliveryQrToken: 'SOL-QR-2001',
      createdAt: '2026-12-10T09:00:00Z',
      items: [
        {
          id: 'i-1',
          orderId: 'o-1',
          productId: 'p-1',
          productNameAr: 'زيت زيتون',
          producerId: 'u-farmer-1',
          producerName: 'عمار بوزيد',
          unit: 'لتر',
          quantity: 10,
          unitPrice: 920,
          lineTotal: 9200,
          itemStatus: 'PENDING',
        },
        {
          id: 'i-2',
          orderId: 'o-1',
          productId: 'p-3',
          productNameAr: 'تين جبلي',
          producerId: 'u-farmer-near',
          producerName: 'حكيم زغدود',
          unit: 'كغ',
          quantity: 10,
          unitPrice: 280,
          lineTotal: 2800,
          itemStatus: 'PENDING',
        },
      ],
    },
  ];

  const route = buildNearestNeighborBatchRoute({
    zoneHub: 'فرجيوة',
    deliverySlot: 'MORNING_06_09',
    orders,
    users,
  });

  assert.equal(route.stops[0].stopType, 'HUB_DEPOT');
  assert.equal(route.stops[1].stopType, 'PICKUP_FARMER');
  assert.equal(route.stops[1].entityId, 'u-farmer-near'); // nearest farmer visited first
  assert.equal(route.stops[2].stopType, 'PICKUP_FARMER');
  assert.equal(route.stops[3].stopType, 'DROPOFF_BUYER');
  assert.ok(haversineKm({ lat: 36.4089, lng: 5.9447 }, { lat: 36.415, lng: 5.955 }) > 0);
});

test('verifyQrHandshake enforces DRIVER RBAC and prevents QR spoofing', () => {
  const order: Order = {
    id: 'o-9',
    orderNumber: 'MLA-9001',
    buyerId: 'b-1',
    buyerName: 'مطعم النخيل',
    buyerRole: 'MERCHANT',
    daira: 'ميلة المركز',
    commune: 'ميلة',
    orderType: 'B2B',
    deliverySlot: 'MORNING_06_09',
    scheduledDate: '2026-12-11',
    subtotal: 5000,
    deliveryFee: 250,
    platformCommission: 250,
    totalAmount: 5250,
    paymentMethod: 'COD_CASH',
    status: 'PICKED_UP',
    deliveryQrToken: 'SOL-MLA-9001-X7K9',
    createdAt: '2026-12-10T08:00:00Z',
    items: [],
  };

  const spoofingAttempt = verifyQrHandshake({
    actorRole: 'MERCHANT',
    order,
    submittedToken: 'SOL-MLA-9001-X7K9',
  });
  assert.equal(spoofingAttempt.ok, false);
  assert.equal(spoofingAttempt.code, 403);

  const wrongToken = verifyQrHandshake({
    actorRole: 'DRIVER',
    order,
    submittedToken: 'FAKE-TOKEN',
  });
  assert.equal(wrongToken.ok, false);
  assert.equal(wrongToken.code, 400);

  const valid = verifyQrHandshake({
    actorRole: 'DRIVER',
    order,
    submittedToken: 'SOL-MLA-9001-X7K9',
  });
  assert.equal(valid.ok, true);
});

test('WhatsApp order reception and confirmation URLs target Algeria 0558327813 (+213558327813)', () => {
  assert.equal(WHATSAPP_ORDER_PHONE_LOCAL, '0558327813');
  assert.equal(WHATSAPP_ORDER_PHONE_E164, '213558327813');

  const cartUrl = buildWhatsAppCartOrderUrl({
    buyerName: 'مطعم النخيل',
    orderType: 'B2B',
    daira: 'فرجيوة',
    deliverySlot: 'MORNING_06_09',
    paymentMethod: 'B2B_INVOICE_15D',
    items: [
      {
        nameAr: 'زيت زيتون بكر ممتاز',
        quantity: 10,
        unit: 'لتر',
        unitPrice: 920,
      },
    ],
    subtotal: 9200,
    deliveryFee: 280,
    totalAmount: 9480,
  });

  assert.ok(cartUrl.startsWith('https://wa.me/213558327813?text='));
  const decodedCart = decodeURIComponent(cartUrl.split('?text=')[1]);
  assert.ok(decodedCart.includes('زيت زيتون بكر ممتاز'));
  assert.ok(decodedCart.includes('9,480 DZD'));
  assert.ok(decodedCart.includes('فرجيوة'));

  const order: Order = {
    id: 'o-wa-1',
    orderNumber: 'MLA-2612-099',
    buyerId: 'b-1',
    buyerName: 'مطعم النخيل',
    buyerRole: 'MERCHANT',
    daira: 'شلغوم العيد',
    commune: 'شلغوم العيد',
    orderType: 'B2B',
    deliverySlot: 'MORNING_06_09',
    scheduledDate: '2026-12-11',
    subtotal: 9200,
    deliveryFee: 280,
    platformCommission: 460,
    totalAmount: 9480,
    paymentMethod: 'COD_CASH',
    status: 'CONFIRMED',
    deliveryQrToken: 'SOL-QR-099-AB12',
    createdAt: '2026-12-10T08:00:00Z',
    items: [
      {
        id: 'oi-wa-1',
        orderId: 'o-wa-1',
        productId: 'prod-1',
        productNameAr: 'زيت زيتون بكر ممتاز',
        producerId: 'u-farmer-1',
        producerName: 'عمار بوزيد',
        unit: 'لتر',
        quantity: 10,
        unitPrice: 920,
        lineTotal: 9200,
        itemStatus: 'PENDING',
      },
    ],
  };

  const confirmUrl = buildWhatsAppOrderConfirmUrl(order, 'CONFIRM');
  assert.ok(confirmUrl.startsWith('https://wa.me/213558327813?text='));
  const decodedConfirm = decodeURIComponent(confirmUrl.split('?text=')[1]);
  assert.ok(decodedConfirm.includes('MLA-2612-099'));
  assert.ok(decodedConfirm.includes('SOL-QR-099-AB12'));
  assert.ok(decodedConfirm.includes('0558327813'));
});
