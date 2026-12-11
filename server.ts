import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  aggregateDailyHarvest,
  buildNearestNeighborBatchRoute,
  buildWhatsAppOrderConfirmUrl,
  calculateOrderPricing,
  haversineKm,
  InsufficientStockError,
  MILA_ZONES,
  MinimumOrderError,
  reserveInventoryAtomic,
  sanitizeProductsForPublic,
  verifyQrHandshake,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type AuditLogEntry,
  type DeliverySlot,
  type Order,
  type OrderItemInput,
  type OrderType,
  type Product,
  type ProductCategory,
  type UserProfile,
  type UserRole,
} from './src/lib/domain';
import { SEED_AUDIT_LOGS, SEED_ORDERS, SEED_PRODUCTS, SEED_USERS } from './src/lib/seedData';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

interface StoreState {
  users: UserProfile[];
  products: Product[];
  orders: Order[];
  auditLogs: AuditLogEntry[];
  idempotencyCache: Map<string, { status: number; body: unknown }>;
  loginAttempts: Map<string, number[]>;
}

const store: StoreState = {
  users: SEED_USERS.map((u) => ({ ...u })),
  products: SEED_PRODUCTS.map((p) => ({ ...p })),
  orders: SEED_ORDERS.map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) })),
  auditLogs: SEED_AUDIT_LOGS.map((a) => ({ ...a })),
  idempotencyCache: new Map(),
  loginAttempts: new Map(),
};

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || '127.0.0.1';
}

function getActor(req: Request): UserProfile {
  const userId = req.header('x-sol-user-id');
  const found = store.users.find((u) => u.id === userId);
  return found ?? store.users[3]; // default MERCHANT demo profile
}

function appendAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const created: AuditLogEntry = {
    ...entry,
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
  };
  store.auditLogs.unshift(created);
  return created;
}

function sanitizeOrderForRole(order: Order, role: UserRole): Order {
  if (role === 'DRIVER' || role === 'ADMIN') {
    return order;
  }
  const { deliveryLat: _lat, deliveryLng: _lng, ...rest } = order;
  return rest;
}

function checkRateLimit(key: string, maxPerMinute = 5): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (store.loginAttempts.get(key) ?? []).filter((ts) => ts > windowStart);
  if (recent.length >= maxPerMinute) {
    store.loginAttempts.set(key, recent);
    return false;
  }
  recent.push(now);
  store.loginAttempts.set(key, recent);
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health & public zones
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'sol-terroir-api', wilaya: 'Mila-43' });
  });

  app.get('/api/v1/users', (_req: Request, res: Response) => {
    // Strip exact coordinates from user directory listing
    const publicProfiles = store.users.map(({ privateLocation: _loc, ...u }) => u);
    res.json({ users: publicProfiles, zones: MILA_ZONES });
  });

  // Rate-limited auth endpoint (5 req/min per IP + phone)
  app.post('/api/v1/auth/login', (req: Request, res: Response) => {
    const phone = String(req.body?.phone ?? '').trim();
    const ip = getClientIp(req);
    const rateKey = `${ip}:${phone}`;
    if (!checkRateLimit(rateKey, 5)) {
      return res.status(429).json({
        error: 'تم تجاوز الحد الأقصى لمحاولات الدخول (5 محاولات/دقيقة). يرجى الانتظار قليلاً.',
      });
    }
    const user = store.users.find((u) => u.phone === phone);
    if (!user) {
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة.' });
    }
    const { privateLocation: _loc, ...safeUser } = user;
    return res.json({
      user: safeUser,
      tokenType: 'Bearer',
      accessTokenExpiresInSec: 900,
    });
  });

  // Public Catalog (exact coordinates masked)
  app.get('/api/v1/products', (req: Request, res: Response) => {
    const category = req.query.category ? String(req.query.category) : '';
    const daira = req.query.daira ? String(req.query.daira) : '';
    const query = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

    let filtered = store.products;
    if (category && category !== 'الكل') {
      filtered = filtered.filter((p) => p.category === category);
    }
    if (daira && daira !== 'الكل') {
      filtered = filtered.filter((p) => p.daira === daira);
    }
    if (query) {
      filtered = filtered.filter(
        (p) =>
          p.nameAr.toLowerCase().includes(query) ||
          p.commune.toLowerCase().includes(query) ||
          p.farmName.toLowerCase().includes(query)
      );
    }
    res.json({ products: sanitizeProductsForPublic(filtered) });
  });

  // Farmer: Create new product (requires Idempotency-Key + FARMER/ADMIN RBAC)
  app.post('/api/v1/products', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'FARMER' && actor.role !== 'ADMIN') {
      return res.status(403).json({
        error: 'غير مصرح: إضافة المنتجات متاحة لحسابات الفلاحين (FARMER) والإدارة فقط.',
      });
    }

    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey) {
      return res.status(400).json({ error: 'مطلوب ترويسة Idempotency-Key للعمليات المعدلة.' });
    }
    const cacheKey = `${actor.id}:POST:/products:${idempotencyKey}`;
    const cached = store.idempotencyCache.get(cacheKey);
    if (cached) {
      return res.status(cached.status).json(cached.body);
    }

    const nameAr = String(req.body?.nameAr ?? '').trim();
    const category = String(req.body?.category ?? 'خضر موسمية') as ProductCategory;
    const unit = String(req.body?.unit ?? 'كغ').trim();
    const priceB2b = Number(req.body?.priceB2b);
    const priceB2c = Number(req.body?.priceB2c);
    const minOrderB2b = Math.max(1, Number(req.body?.minOrderB2b ?? 10));
    const availableQty = Number(req.body?.availableQty);
    const harvestDate = String(req.body?.harvestDate ?? new Date().toISOString().slice(0, 10));
    const isPreorder = Boolean(req.body?.isPreorder);

    if (!nameAr || !Number.isFinite(priceB2b) || priceB2b <= 0 || !Number.isFinite(priceB2c) || priceB2c <= 0 || !Number.isFinite(availableQty) || availableQty < 0) {
      return res.status(422).json({ error: 'يرجى التحقق من اسم المنتج والأسعار والكمية المتاحة.' });
    }

    const newProduct: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      producerId: actor.id,
      producerName: actor.fullName,
      farmName: actor.businessName ?? actor.fullName,
      daira: actor.daira,
      commune: actor.commune,
      category,
      nameAr,
      unit,
      priceB2b: Math.round(priceB2b),
      priceB2c: Math.round(priceB2c),
      minOrderB2b,
      availableQty: Number(availableQty.toFixed(2)),
      harvestDate,
      isPreorder,
      status: availableQty <= 0 ? 'OUT_OF_STOCK' : availableQty <= 15 ? 'LOW_STOCK' : 'ACTIVE',
      approxDistanceKm: 12.6,
      updatedAt: new Date().toISOString(),
    };

    store.products.unshift(newProduct);
    appendAudit({
      action: 'STOCK_UPDATE',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.fullName,
      targetId: newProduct.id,
      details: `إضافة منتج جديد "${newProduct.nameAr}" بكمية ${newProduct.availableQty} ${newProduct.unit}`,
      ipAddress: getClientIp(req),
    });

    const responseBody = { product: newProduct, idempotentReplay: false };
    store.idempotencyCache.set(cacheKey, { status: 201, body: responseBody });
    return res.status(201).json(responseBody);
  });

  // Farmer: Update own product stock / price (strict ownership RBAC)
  app.patch('/api/v1/products/:id/stock', (req: Request, res: Response) => {
    const actor = getActor(req);
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'المنتج غير موجود.' });
    }
    if (actor.role !== 'ADMIN' && (actor.role !== 'FARMER' || product.producerId !== actor.id)) {
      return res.status(403).json({
        error: 'غير مصرح: لا يمكن للفلاح تعديل مخزون أو تسعيرة منتج يخص مزرعة أخرى.',
      });
    }

    const idempotencyKey = req.header('Idempotency-Key');
    if (idempotencyKey) {
      const cacheKey = `${actor.id}:PATCH:${product.id}:${idempotencyKey}`;
      const cached = store.idempotencyCache.get(cacheKey);
      if (cached) {
        return res.status(cached.status).json(cached.body);
      }
    }

    const nextQty =
      req.body?.availableQty !== undefined ? Number(req.body.availableQty) : product.availableQty;
    const nextPriceB2b =
      req.body?.priceB2b !== undefined ? Number(req.body.priceB2b) : product.priceB2b;

    if (!Number.isFinite(nextQty) || nextQty < 0 || !Number.isFinite(nextPriceB2b) || nextPriceB2b <= 0) {
      return res.status(422).json({ error: 'قيم الكمية أو السعر غير صالحة.' });
    }

    const priceChanged = nextPriceB2b !== product.priceB2b;
    product.availableQty = Number(nextQty.toFixed(2));
    product.priceB2b = Math.round(nextPriceB2b);
    product.status =
      product.availableQty <= 0 ? 'OUT_OF_STOCK' : product.availableQty <= 15 ? 'LOW_STOCK' : 'ACTIVE';
    product.updatedAt = new Date().toISOString();

    appendAudit({
      action: priceChanged ? 'PRICE_UPDATE' : 'STOCK_UPDATE',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.fullName,
      targetId: product.id,
      details: `تحديث "${product.nameAr}": الكمية=${product.availableQty} ${product.unit}، سعر B2B=${product.priceB2b} DZD`,
      ipAddress: getClientIp(req),
    });

    const responseBody = { product };
    if (idempotencyKey) {
      store.idempotencyCache.set(`${actor.id}:PATCH:${product.id}:${idempotencyKey}`, {
        status: 200,
        body: responseBody,
      });
    }
    return res.json(responseBody);
  });

  // Orders listing (masked coordinates for non-driver roles)
  app.get('/api/v1/orders', (req: Request, res: Response) => {
    const actor = getActor(req);
    const visibleOrders = store.orders
      .filter((o) => {
        if (actor.role === 'ADMIN' || actor.role === 'DRIVER') return true;
        if (actor.role === 'FARMER') {
          return o.items.some((item) => item.producerId === actor.id);
        }
        return o.buyerId === actor.id || actor.role === 'MERCHANT' || actor.role === 'CONSUMER';
      })
      .map((o) => sanitizeOrderForRole(o, actor.role));
    res.json({ orders: visibleOrders });
  });

  // Create order with atomic inventory locking, B2B/B2C commission, terrain fee, and Idempotency-Key
  app.post('/api/v1/orders', (req: Request, res: Response) => {
    const actor = getActor(req);
    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey) {
      return res.status(400).json({ error: 'مطلوب ترويسة Idempotency-Key لإنشاء الطلب.' });
    }
    const cacheKey = `${actor.id}:POST:/orders:${idempotencyKey}`;
    const cached = store.idempotencyCache.get(cacheKey);
    if (cached) {
      return res.status(cached.status).json(cached.body);
    }

    const orderType = (req.body?.orderType === 'B2B' ? 'B2B' : 'B2C') as OrderType;
    const deliverySlot = (
      req.body?.deliverySlot === 'IMMEDIATE' ? 'IMMEDIATE' : 'MORNING_06_09'
    ) as DeliverySlot;
    const daira = String(req.body?.daira ?? actor.daira);
    const scheduledDate = String(req.body?.scheduledDate ?? '2026-12-11');
    const paymentMethod = (req.body?.paymentMethod ??
      (orderType === 'B2B' ? 'B2B_INVOICE_15D' : 'COD_CASH')) as Order['paymentMethod'];
    const itemsInput = Array.isArray(req.body?.items) ? (req.body.items as OrderItemInput[]) : [];

    try {
      const { updatedProducts, resolvedItems } = reserveInventoryAtomic(
        store.products,
        itemsInput,
        orderType
      );
      store.products = updatedProducts;

      const subtotal = resolvedItems.reduce(
        (sum, r) => sum + Math.round(r.unitPrice * r.quantity),
        0
      );

      const zone = MILA_ZONES.find((z) => z.daira === daira) ?? MILA_ZONES[0];
      const firstProducer = store.users.find((u) => u.id === resolvedItems[0].product.producerId);
      const distanceKm = Math.max(
        4,
        haversineKm(firstProducer?.privateLocation ?? zone.hubPoint, actor.privateLocation)
      );

      const pricing = calculateOrderPricing({
        subtotal,
        orderType,
        distanceKm,
        deliverySlot,
      });

      const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
      const seqNum = String(44 + store.orders.length).padStart(3, '0');
      const orderNumber = `MLA-2612-${seqNum}`;
      const qrToken = `SOL-QR-${seqNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        buyerId: actor.id,
        buyerName: actor.businessName ?? actor.fullName,
        buyerRole: actor.role,
        daira: zone.daira,
        commune: zone.commune,
        orderType,
        deliverySlot,
        scheduledDate,
        subtotal: pricing.subtotal,
        deliveryFee: pricing.deliveryFee,
        platformCommission: pricing.platformCommission,
        totalAmount: pricing.totalAmount,
        paymentMethod,
        status: 'CONFIRMED',
        deliveryLat: actor.privateLocation.lat,
        deliveryLng: actor.privateLocation.lng,
        deliveryQrToken: qrToken,
        createdAt: new Date().toISOString(),
        items: resolvedItems.map((r, idx) => ({
          id: `oi-${orderId}-${idx + 1}`,
          orderId,
          productId: r.product.id,
          productNameAr: r.product.nameAr,
          producerId: r.product.producerId,
          producerName: r.product.producerName,
          unit: r.product.unit,
          quantity: r.quantity,
          unitPrice: r.unitPrice,
          lineTotal: Math.round(r.unitPrice * r.quantity),
          itemStatus: 'PENDING',
        })),
      };

      store.orders.unshift(newOrder);
      appendAudit({
        action: 'ORDER_CREATED',
        actorId: actor.id,
        actorRole: actor.role,
        actorName: actor.fullName,
        targetId: newOrder.orderNumber,
        details: `طلب ${orderType} بقيمة ${newOrder.totalAmount} DZD (عمولة ${newOrder.platformCommission} DZD) · قفل مخزون ذري`,
        ipAddress: getClientIp(req),
      });

      const responseBody = {
        order: sanitizeOrderForRole(newOrder, actor.role),
        pricing,
      };
      store.idempotencyCache.set(cacheKey, { status: 201, body: responseBody });
      return res.status(201).json(responseBody);
    } catch (err) {
      if (err instanceof InsufficientStockError) {
        return res.status(409).json({ error: err.message });
      }
      if (err instanceof MinimumOrderError) {
        return res.status(422).json({ error: err.message });
      }
      return res.status(400).json({ error: (err as Error).message || 'تعذر إنشاء الطلب.' });
    }
  });

  // Farmer Morning Harvest Aggregation
  app.get('/api/v1/orders/producer/:id/daily-harvest', (req: Request, res: Response) => {
    const scheduledDate = String(req.query.date ?? '2026-12-11');
    const producerId = req.params.id === 'all' ? undefined : req.params.id;
    const harvestCards = aggregateDailyHarvest(store.orders, scheduledDate, producerId);
    res.json({ scheduledDate, harvestCards });
  });

  // GIS Nearest-Neighbor Batch Route (DRIVER / ADMIN only)
  app.get('/api/v1/logistics/batch-route', (req: Request, res: Response) => {
    const actor = getActor(req);
    if (actor.role !== 'DRIVER' && actor.role !== 'ADMIN') {
      return res.status(403).json({
        error: 'حماية البيانات الجغرافية: إحداثيات المزارع والمنازل الدقيقة متاحة حصراً للموصّل المكلّف (DRIVER) أو الإدارة.',
      });
    }
    const zoneHub = String(req.query.zoneHub ?? 'فرجيوة');
    const deliverySlot = (
      req.query.slot === 'IMMEDIATE' ? 'IMMEDIATE' : 'MORNING_06_09'
    ) as DeliverySlot;

    const route = buildNearestNeighborBatchRoute({
      zoneHub,
      deliverySlot,
      orders: store.orders,
      users: store.users,
    });
    return res.json({ route });
  });

  // QR Handshake Confirmation (DRIVER / ADMIN RBAC)
  app.post('/api/v1/orders/:id/confirm-qr', (req: Request, res: Response) => {
    const actor = getActor(req);
    const order = store.orders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'الطلب غير موجود.' });
    }

    const submittedToken = String(req.body?.qrToken ?? '');
    const check = verifyQrHandshake({ actorRole: actor.role, order, submittedToken });
    if (!check.ok) {
      appendAudit({
        action: 'QR_CONFIRMED',
        actorId: actor.id,
        actorRole: actor.role,
        actorName: actor.fullName,
        targetId: order.orderNumber,
        details: `محاولة تحقق QR مرفوضة (${check.code}): ${check.reason}`,
        ipAddress: getClientIp(req),
      });
      return res.status(check.code).json({ error: check.reason });
    }

    order.status = 'DELIVERED';
    order.deliveredAt = new Date().toISOString();
    order.deliveredByDriverId = actor.id;
    order.items = order.items.map((item) => ({ ...item, itemStatus: 'LOADED' }));

    appendAudit({
      action: 'QR_CONFIRMED',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.fullName,
      targetId: order.orderNumber,
      details: `تأكيد تسليم مزدوج QR بنجاح · رمز ${order.deliveryQrToken}`,
      ipAddress: getClientIp(req),
    });

    return res.json({ order: sanitizeOrderForRole(order, actor.role) });
  });

  // WhatsApp Order Reception & Confirmation (Algeria 0558327813)
  app.post('/api/v1/orders/:id/whatsapp-confirm', (req: Request, res: Response) => {
    const actor = getActor(req);
    const order = store.orders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'الطلب غير موجود.' });
    }
    if (order.status === 'CANCELLED') {
      return res.status(409).json({ error: 'لا يمكن تأكيد طلب ملغى عبر واتساب.' });
    }

    if (order.status === 'CREATED') {
      order.status = 'CONFIRMED';
    }

    appendAudit({
      action: 'WHATSAPP_CONFIRMED',
      actorId: actor.id,
      actorRole: actor.role,
      actorName: actor.fullName,
      targetId: order.orderNumber,
      details: `تلقي وتأكيد الطلبية عبر واتساب الجزائر ${WHATSAPP_ORDER_PHONE_LOCAL}`,
      ipAddress: getClientIp(req),
    });

    return res.json({
      order: sanitizeOrderForRole(order, actor.role),
      whatsappPhone: WHATSAPP_ORDER_PHONE_LOCAL,
      whatsappUrl: buildWhatsAppOrderConfirmUrl(order, 'CONFIRM'),
    });
  });

  // Immutable Audit Logs
  app.get('/api/v1/audit-logs', (_req: Request, res: Response) => {
    res.json({ logs: store.auditLogs.slice(0, 60) });
  });

  // Mount Vite or static build
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SOL Terroir API & Web server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SOL Terroir server:', err);
  process.exit(1);
});
