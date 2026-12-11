import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageCircle, Moon, ShoppingBag, Sun } from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { DriverGisView } from './components/DriverGisView';
import { FarmerPortalView } from './components/FarmerPortalView';
import { MarketplaceView } from './components/MarketplaceView';
import { OperationsView } from './components/OperationsView';
import { SolBrandLogo } from './components/SolBrandLogo';
import {
  WHATSAPP_ORDER_PHONE_E164,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type AuditLogEntry,
  type BatchRouteResult,
  type DailyHarvestCard,
  type DeliverySlot,
  type OfflineSyncItem,
  type Order,
  type OrderType,
  type Product,
  type ProductCategory,
  type UserProfile,
} from './lib/domain';
import { SEED_USERS } from './lib/seedData';

type NavTab = 'marketplace' | 'farmer' | 'driver' | 'operations' | 'architecture';
type ThemeMode = 'light' | 'night';

const SYNC_QUEUE_STORAGE_KEY = 'sol_terroir_sync_queue_v1';
const THEME_STORAGE_KEY = 'sol_terroir_theme_v1';

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const ROLE_LABELS_AR: Record<UserProfile['role'], string> = {
  FARMER: 'فلاح منتج',
  MERCHANT: 'مطعم / تاجر B2B',
  CONSUMER: 'مستهلك B2C',
  DRIVER: 'موصّل مسارات GIS',
  ADMIN: 'إدارة العمليات والأمن',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('marketplace');
  const [users, setUsers] = useState<UserProfile[]>(SEED_USERS);
  const [activeUserId, setActiveUserId] = useState<string>('u-merchant-1');

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [harvestCards, setHarvestCards] = useState<DailyHarvestCard[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [orderType, setOrderType] = useState<OrderType>('B2B');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [zoneHub, setZoneHub] = useState<string>('فرجيوة');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>('MORNING_06_09');
  const [routeResult, setRouteResult] = useState<BatchRouteResult | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [isOffline, setIsOffline] = useState(false);
  const [syncQueue, setSyncQueue] = useState<OfflineSyncItem[]>(() => {
    try {
      const saved = localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as OfflineSyncItem[]) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'night' ? 'night' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme === 'night' ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) ?? users[0],
    [users, activeUserId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(syncQueue));
    } catch {
      // Ignore storage quota errors
    }
  }, [syncQueue]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshData = useCallback(async () => {
    const headers = { 'X-SOL-User-Id': activeUserId };
    try {
      const [usersRes, prodRes, ordRes, harvestRes, auditRes] = await Promise.all([
        fetch('/api/v1/users'),
        fetch('/api/v1/products'),
        fetch('/api/v1/orders', { headers }),
        fetch('/api/v1/orders/producer/all/daily-harvest?date=2026-12-11'),
        fetch('/api/v1/audit-logs', { headers }),
      ]);

      if (usersRes.ok) {
        const uData = await usersRes.json();
        if (Array.isArray(uData.users) && uData.users.length > 0) {
          setUsers(uData.users);
        }
      }
      if (prodRes.ok) {
        const pData = await prodRes.json();
        setProducts(pData.products ?? []);
      }
      if (ordRes.ok) {
        const oData = await ordRes.json();
        setOrders(oData.orders ?? []);
      }
      if (harvestRes.ok) {
        const hData = await harvestRes.json();
        setHarvestCards(hData.harvestCards ?? []);
      }
      if (auditRes.ok) {
        const aData = await auditRes.json();
        setAuditLogs(aData.logs ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeUserId]);

  const refreshBatchRoute = useCallback(async () => {
    if (activeTab !== 'driver') {
      return;
    }
    if (activeUser.role !== 'DRIVER' && activeUser.role !== 'ADMIN') {
      setRouteResult(null);
      setRouteError(
        'حماية البيانات الجغرافية: إحداثيات المزارع والمنازل الدقيقة متاحة حصراً للموصّل المكلّف (DRIVER) أو الإدارة.'
      );
      return;
    }
    const headers = { 'X-SOL-User-Id': activeUserId };
    const res = await fetch(
      `/api/v1/logistics/batch-route?zoneHub=${encodeURIComponent(zoneHub)}&slot=${deliverySlot}`,
      { headers }
    );
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: 'تعذر تحميل المسار الجغرافي.' }));
      setRouteResult(null);
      setRouteError(errBody.error ?? 'غير مصرح بالوصول إلى الإحداثيات الدقيقة.');
      return;
    }
    const data = await res.json();
    setRouteError(null);
    setRouteResult(data.route);
  }, [activeTab, activeUser.role, activeUserId, zoneHub, deliverySlot]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    refreshBatchRoute();
  }, [refreshBatchRoute]);

  const handleRoleSwitch = (userId: string) => {
    setActiveUserId(userId);
    const chosen = users.find((u) => u.id === userId);
    if (chosen?.role === 'CONSUMER') setOrderType('B2C');
    if (chosen?.role === 'MERCHANT') setOrderType('B2B');
  };

  const handleAddToCart = (product: Product, quantity: number) => {
    if (quantity <= 0) return;
    setCart((prev) => {
      const existing = prev.find((e) => e.product.id === product.id);
      if (existing) {
        return prev.map((e) =>
          e.product.id === product.id ? { ...e, quantity: e.quantity + quantity } : e
        );
      }
      return [...prev, { product, quantity }];
    });
    showToast(`أُضيف ${product.nameAr} (${quantity} ${product.unit}) إلى السلة`);
  };

  const handleUpdateCartQty = (productId: string, quantity: number) => {
    setCart((prev) =>
      prev.map((e) => (e.product.id === productId ? { ...e, quantity } : e))
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((e) => e.product.id !== productId));
  };

  const handleSubmitOrder = async (params: {
    daira: string;
    deliverySlot: DeliverySlot;
    paymentMethod: Order['paymentMethod'];
  }): Promise<Order> => {
    const idempotencyKey = generateUuidV4();
    const res = await fetch('/api/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SOL-User-Id': activeUserId,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        orderType,
        daira: params.daira,
        deliverySlot: params.deliverySlot,
        paymentMethod: params.paymentMethod,
        scheduledDate: '2026-12-11',
        items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'تعذر إنشاء الطلب.');
    }

    setCart([]);
    await Promise.all([refreshData(), refreshBatchRoute()]);
    return data.order as Order;
  };

  const handleQueueOrCreateProduct = async (input: {
    nameAr: string;
    category: ProductCategory;
    unit: string;
    priceB2b: number;
    priceB2c: number;
    minOrderB2b: number;
    availableQty: number;
    harvestDate: string;
    isPreorder: boolean;
  }) => {
    const idempotencyKey = generateUuidV4();
    if (isOffline) {
      const queued: OfflineSyncItem = {
        id: `sync-${Date.now()}`,
        idempotencyKey,
        actionType: 'CREATE_PRODUCT',
        summary: `إضافة "${input.nameAr}" (${input.availableQty} ${input.unit})`,
        payload: input as unknown as Record<string, unknown>,
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      };
      setSyncQueue((prev) => [...prev, queued]);
      return;
    }

    const res = await fetch('/api/v1/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SOL-User-Id': activeUserId,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'فشلت إضافة المحصول.');
    }
    await refreshData();
  };

  const handleUpdateStock = async (productId: string, nextQty: number) => {
    const idempotencyKey = generateUuidV4();
    const target = products.find((p) => p.id === productId);
    if (isOffline) {
      const queued: OfflineSyncItem = {
        id: `sync-${Date.now()}`,
        idempotencyKey,
        actionType: 'UPDATE_STOCK',
        summary: `تعديل مخزون "${target?.nameAr ?? productId}" إلى ${nextQty}`,
        payload: { productId, availableQty: nextQty },
        createdAt: new Date().toISOString(),
        status: 'PENDING',
      };
      setSyncQueue((prev) => [...prev, queued]);
      return;
    }

    const res = await fetch(`/api/v1/products/${productId}/stock`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-SOL-User-Id': activeUserId,
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ availableQty: nextQty }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'تعذر تحديث المخزون.');
    }
    await refreshData();
  };

  const handleFlushSyncQueue = async () => {
    const nextQueue = [...syncQueue];
    for (let i = 0; i < nextQueue.length; i++) {
      const item = nextQueue[i];
      if (item.status !== 'PENDING') continue;

      if (item.actionType === 'CREATE_PRODUCT') {
        const res = await fetch('/api/v1/products', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-SOL-User-Id': activeUserId,
            'Idempotency-Key': item.idempotencyKey,
          },
          body: JSON.stringify(item.payload),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'فشل المزامنة' }));
          throw new Error(err.error);
        }
        nextQueue[i] = { ...item, status: 'SYNCED' };
      } else if (item.actionType === 'UPDATE_STOCK') {
        const res = await fetch(`/api/v1/products/${item.payload.productId}/stock`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-SOL-User-Id': activeUserId,
            'Idempotency-Key': item.idempotencyKey,
          },
          body: JSON.stringify({ availableQty: item.payload.availableQty }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ error: 'فشل المزامنة' }));
          throw new Error(err.error);
        }
        nextQueue[i] = { ...item, status: 'SYNCED' };
      }
    }
    setSyncQueue(nextQueue);
    await refreshData();
  };

  const handleConfirmQr = async (orderId: string, qrToken: string) => {
    const res = await fetch(`/api/v1/orders/${orderId}/confirm-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SOL-User-Id': activeUserId,
      },
      body: JSON.stringify({ qrToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      await refreshData();
      throw new Error(data.error || 'فشل تأكيد رمز QR.');
    }
    await Promise.all([refreshData(), refreshBatchRoute()]);
  };

  const handleWhatsAppConfirm = async (orderId: string) => {
    const res = await fetch(`/api/v1/orders/${orderId}/whatsapp-confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SOL-User-Id': activeUserId,
      },
    });
    if (res.ok) {
      await refreshData();
      showToast(`تم تسجيل تأكيد الطلبية عبر واتساب (${WHATSAPP_ORDER_PHONE_LOCAL})`);
    }
  };

  const handleTestRateLimit = async (): Promise<{ status: number; message: string }> => {
    const testPhone = '0550781920';
    let lastStatus = 200;
    let lastMessage = 'OK';
    for (let i = 0; i < 6; i++) {
      const r = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: testPhone }),
      });
      lastStatus = r.status;
      const body = await r.json().catch(() => ({}));
      lastMessage = body.error || `تم التحقق بنجاح (محاولة ${i + 1})`;
    }
    return { status: lastStatus, message: lastMessage };
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + 1, 0),
    [cart]
  );

  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'marketplace', label: 'السوق' },
    { id: 'farmer', label: 'بوابة الفلاح' },
    { id: 'driver', label: 'الموصّل وGIS' },
    { id: 'operations', label: 'العمليات' },
    { id: 'architecture', label: 'المعمارية' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-sol-stone text-sol-ink overflow-x-hidden">
      {/* Top Bar Contract: Exactly 3 zones separated by gap-8 on desktop */}
      <header className="sticky top-0 z-40 bg-sol-linen/92 backdrop-blur-md border-b border-sol-border">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Single-line brand mark */}
          <a
            href="#marketplace"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('marketplace');
            }}
            className="whitespace-nowrap shrink-0 focus:outline-none"
          >
            <SolBrandLogo />
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-sol-muted"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-sol-pine text-sol-pine font-semibold'
                    : 'border-transparent hover:text-sol-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Theme Toggle + Primary Cart CTA */}
          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'night' : 'light'))}
              aria-label={theme === 'light' ? 'التبديل إلى الوضع الليلي' : 'التبديل إلى الوضع النهاري'}
              aria-pressed={theme === 'night'}
              data-testid="theme-toggle-btn"
              className="min-h-[40px] min-w-[40px] sm:px-3 py-2 inline-flex items-center justify-center gap-1.5 bg-sol-stone hover:bg-sol-emerald-tint border border-sol-border text-sol-ink text-xs font-semibold rounded-[var(--sol-radius-control)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon size={15} className="text-sol-pine" aria-hidden="true" />
                  <span className="hidden sm:inline">ليلي</span>
                </>
              ) : (
                <>
                  <Sun size={15} className="text-sol-oak" aria-hidden="true" />
                  <span className="hidden sm:inline">نهاري</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 inline-flex items-center gap-2 bg-sol-pine hover:bg-sol-pine-deep text-white text-xs font-semibold rounded-[var(--sol-radius-control)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag size={15} aria-hidden="true" />
              <span>سلة الطلبات</span>
              <span dir="ltr" className="font-mono tabular-data">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <nav
          aria-label="التنقل على الجوال"
          className="flex md:hidden items-center gap-4 px-4 pb-2.5 overflow-x-auto text-xs font-medium text-sol-muted border-t border-sol-border/60 pt-2"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`pb-1 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id
                  ? 'border-sol-pine text-sol-pine font-semibold'
                  : 'border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-7 space-y-7">
        {/* Sleek Contextual RBAC Identity Bar */}
        <section
          aria-label="تبديل الدور والصلاحيات"
          className="bg-sol-linen/80 border border-sol-border rounded-[var(--sol-radius-control)] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-xs text-sol-muted flex flex-wrap items-center gap-2">
            <span className="font-semibold text-sol-ink">الجلسة النشطة:</span>
            <span className="font-semibold text-sol-pine">{activeUser?.fullName}</span>
            <span aria-hidden="true">·</span>
            <span>{activeUser ? ROLE_LABELS_AR[activeUser.role] : ''}</span>
            <span aria-hidden="true">·</span>
            <span>دائرة {activeUser?.daira}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto min-w-0">
            <label htmlFor="rbac-role-select" className="text-xs font-medium text-sol-muted whitespace-nowrap">
              تبديل الحساب:
            </label>
            <select
              id="rbac-role-select"
              value={activeUserId}
              onChange={(e) => handleRoleSwitch(e.target.value)}
              className="w-full sm:w-auto max-w-full min-h-[38px] px-3 py-1.5 bg-sol-stone border border-sol-border rounded-lg text-xs font-medium text-sol-ink truncate focus:outline-none focus:border-sol-pine"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} — {ROLE_LABELS_AR[u.role]} ({u.role})
                </option>
              ))}
            </select>
          </div>
        </section>

        {toastMsg && (
          <div
            role="status"
            className="p-3.5 bg-sol-emerald-tint border border-sol-emerald/40 rounded-[var(--sol-radius-control)] text-sm font-medium text-sol-pine"
          >
            {toastMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="جارٍ التحميل">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'marketplace' ? (
          <MarketplaceView
            products={products}
            orderType={orderType}
            onOrderTypeChange={setOrderType}
            onAddToCart={handleAddToCart}
            onNavigateToDriver={() => setActiveTab('driver')}
          />
        ) : activeTab === 'farmer' ? (
          <FarmerPortalView
            activeUser={activeUser}
            products={products}
            harvestCards={harvestCards}
            isOffline={isOffline}
            onToggleOffline={() => setIsOffline((prev) => !prev)}
            syncQueue={syncQueue}
            onQueueOrCreateProduct={handleQueueOrCreateProduct}
            onUpdateStock={handleUpdateStock}
            onFlushSyncQueue={handleFlushSyncQueue}
            onSwitchToFarmer={() => handleRoleSwitch('u-farmer-1')}
          />
        ) : activeTab === 'driver' ? (
          <DriverGisView
            activeUser={activeUser}
            zoneHub={zoneHub}
            deliverySlot={deliverySlot}
            onZoneChange={setZoneHub}
            onSlotChange={setDeliverySlot}
            routeResult={routeResult}
            routeError={routeError}
            orders={orders}
            onConfirmQr={handleConfirmQr}
            onSwitchToDriver={() => handleRoleSwitch('u-driver-1')}
          />
        ) : activeTab === 'operations' ? (
          <OperationsView
            orders={orders}
            auditLogs={auditLogs}
            onTestRateLimit={handleTestRateLimit}
            onWhatsAppConfirm={handleWhatsAppConfirm}
          />
        ) : (
          <ArchitectureView />
        )}
      </main>

      <footer className="border-t border-sol-border bg-sol-linen py-6 mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-sol-muted">
          <p>SOL Terroir · منظومة سلاسل الإمداد الفلاحية الذكية — ولاية ميلة، الجزائر</p>
          <a
            href={`https://wa.me/${WHATSAPP_ORDER_PHONE_E164}`}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="footer-whatsapp-link"
            className="inline-flex items-center gap-1.5 text-sol-pine font-semibold hover:underline"
          >
            <MessageCircle size={14} className="text-sol-emerald" aria-hidden="true" />
            <span>تلقي وتأكيد الطلبيات عبر واتساب:</span>
            <span dir="ltr" className="font-mono tabular-data font-bold">
              {WHATSAPP_ORDER_PHONE_LOCAL}
            </span>
            <span>الجزائر</span>
          </a>
          <p className="font-mono tabular-data">PostgreSQL + PostGIS · Redis · FastAPI · Flutter RTL</p>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        orderType={orderType}
        buyerName={activeUser?.businessName ?? activeUser?.fullName}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onSubmitOrder={handleSubmitOrder}
        onWhatsAppConfirm={handleWhatsAppConfirm}
      />
    </div>
  );
}
