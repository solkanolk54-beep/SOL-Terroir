import React, { useMemo, useState } from 'react';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import type {
  DailyHarvestCard,
  OfflineSyncItem,
  Product,
  ProductCategory,
  UserProfile,
} from '../lib/domain';

interface FarmerPortalViewProps {
  activeUser: UserProfile;
  products: Product[];
  harvestCards: DailyHarvestCard[];
  isOffline: boolean;
  onToggleOffline: () => void;
  syncQueue: OfflineSyncItem[];
  onQueueOrCreateProduct: (input: {
    nameAr: string;
    category: ProductCategory;
    unit: string;
    priceB2b: number;
    priceB2c: number;
    minOrderB2b: number;
    availableQty: number;
    harvestDate: string;
    isPreorder: boolean;
  }) => Promise<void>;
  onUpdateStock: (productId: string, nextQty: number) => Promise<void>;
  onFlushSyncQueue: () => Promise<void>;
  onSwitchToFarmer: () => void;
}

export const FarmerPortalView: React.FC<FarmerPortalViewProps> = ({
  activeUser,
  products,
  harvestCards,
  isOffline,
  onToggleOffline,
  syncQueue,
  onQueueOrCreateProduct,
  onUpdateStock,
  onFlushSyncQueue,
  onSwitchToFarmer,
}) => {
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState<ProductCategory>('خضر موسمية');
  const [unit, setUnit] = useState('كغ');
  const [priceB2b, setPriceB2b] = useState('140');
  const [priceB2c, setPriceB2c] = useState('180');
  const [minOrderB2b, setMinOrderB2b] = useState('20');
  const [availableQty, setAvailableQty] = useState('120');
  const [harvestDate, setHarvestDate] = useState('2026-12-10');
  const [isPreorder, setIsPreorder] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const pendingCount = useMemo(
    () => syncQueue.filter((item) => item.status === 'PENDING').length,
    [syncQueue]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!nameAr.trim()) {
      setFeedback({ type: 'err', text: 'يرجى إدخال اسم المحصول بالعربية.' });
      return;
    }
    setBusy(true);
    try {
      await onQueueOrCreateProduct({
        nameAr: nameAr.trim(),
        category,
        unit,
        priceB2b: Number(priceB2b),
        priceB2c: Number(priceB2c),
        minOrderB2b: Number(minOrderB2b),
        availableQty: Number(availableQty),
        harvestDate,
        isPreorder,
      });
      setNameAr('');
      setFeedback({
        type: 'ok',
        text: isOffline
          ? 'تم حفظ الدفعة في طابور SQLite المحلي (FIFO) بمفتاح عدم تكرار UUIDv4.'
          : 'تم نشر المحصول وتحديث الكتالوج بنجاح.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    setFeedback(null);
    const nextQty = Math.max(0, Number((product.availableQty + delta).toFixed(2)));
    try {
      await onUpdateStock(product.id, nextQty);
      setFeedback({
        type: 'ok',
        text: isOffline
          ? `أُدرج تعديل مخزون "${product.nameAr}" في طابور المزامنة المحلي.`
          : `تم تحديث مخزون "${product.nameAr}" إلى ${nextQty} ${product.unit}.`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="space-y-8">
      {/* Offline-First & Role Context Bar */}
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-sol-pine">
            بوابة الفلاح والمزامنة الميدانية (Offline-First)
          </h1>
          <p className="text-sm text-sol-muted">
            الحساب النشط: {activeUser.fullName} · الدور: <span className="font-mono">{activeUser.role}</span> ·{' '}
            {activeUser.daira}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeUser.role !== 'FARMER' && activeUser.role !== 'ADMIN' && (
            <button
              type="button"
              onClick={onSwitchToFarmer}
              className="min-h-[42px] px-4 py-2 bg-sol-oak-tint border border-sol-border text-sol-walnut text-xs font-semibold rounded-[var(--sol-radius-control)] cursor-pointer"
            >
              التبديل إلى حساب الفلاح (عمار بوزيد)
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOffline}
            className={`min-h-[42px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-[var(--sol-radius-control)] border transition-colors cursor-pointer ${
              isOffline
                ? 'bg-sol-amber-tint border-sol-amber text-sol-amber'
                : 'bg-sol-emerald-tint border-sol-emerald text-sol-pine'
            }`}
          >
            {isOffline ? <CloudOff size={15} aria-hidden="true" /> : <Wifi size={15} aria-hidden="true" />}
            <span>{isOffline ? 'وضع عدم الاتصال (Offline-First)' : 'متصل بالخادم المركزي'}</span>
          </button>

          <button
            type="button"
            disabled={isOffline || pendingCount === 0 || busy}
            onClick={async () => {
              setBusy(true);
              setFeedback(null);
              try {
                await onFlushSyncQueue();
                setFeedback({ type: 'ok', text: 'تمت مزامنة طابور FIFO بنجاح بدون تكرار.' });
              } catch (err) {
                setFeedback({ type: 'err', text: (err as Error).message });
              } finally {
                setBusy(false);
              }
            }}
            className="min-h-[42px] px-4 py-2 inline-flex items-center gap-2 bg-sol-pine hover:bg-sol-pine-deep disabled:bg-sol-border disabled:text-sol-muted text-white text-xs font-semibold rounded-[var(--sol-radius-control)] cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>مزامنة الطابور</span>
            <span dir="ltr" className="font-mono tabular-data">({pendingCount})</span>
          </button>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`p-4 rounded-[var(--sol-radius-control)] border text-sm font-medium ${
            feedback.type === 'ok'
              ? 'bg-sol-emerald-tint border-sol-emerald/40 text-sol-pine'
              : 'bg-sol-danger-tint border-sol-danger/40 text-sol-danger'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Morning Harvest Aggregation */}
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-sol-ink">
              قائمة الجني الصباحي المجمعة (فجر 2026-12-11)
            </h2>
            <p className="text-xs text-sol-muted">
              تجميع آلي لكل الكميات المطلوبة عبر طلبات المطاعم والمستهلكين المجدولة في بطاقة واحدة.
            </p>
          </div>
          <span className="font-mono text-xs tabular-data text-sol-telemetry font-semibold">
            GET /api/v1/orders/producer/daily-harvest
          </span>
        </div>

        {harvestCards.length === 0 ? (
          <p className="text-sm text-sol-muted py-4">
            لا توجد كميات مطلوبة للجني الصباحي حالياً.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {harvestCards.map((card) => (
              <div
                key={`${card.producerId}-${card.productId}`}
                className="bg-sol-oak-tint/70 border border-sol-border rounded-[var(--sol-radius-control)] p-4 space-y-2"
              >
                <p className="text-xs text-sol-walnut font-medium">
                  المنتج: {card.producerName} · {card.ordersCount} طلبات مجمعة
                </p>
                <h3 className="text-base font-bold text-sol-ink">{card.productNameAr}</h3>
                <p className="text-2xl font-bold font-mono tabular-data text-sol-pine">
                  {card.totalQtyRequired} <span className="text-sm font-sans">{card.unit}</span>
                </p>
                <p className="text-xs font-mono tabular-data text-sol-muted">
                  الطلبات: {card.orderNumbers.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main 2-column grid: Add Harvest Form + Sync Queue & Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form: Add Harvest Product */}
        <section className="lg:col-span-5 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-4">
          <h2 className="text-lg font-bold text-sol-pine">إضافة محصول أو دفعة جني جديدة</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-semibold text-sol-ink mb-1">
                اسم المحصول بالعربية
              </label>
              <input
                id="prod-name"
                type="text"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: فلفل أخضر حلو — قطف الفجر"
                className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-sol-ink mb-1">
                  التصنيف
                </label>
                <select
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
                >
                  <option value="خضر موسمية">خضر موسمية</option>
                  <option value="زيوت وزيتون">زيوت وزيتون</option>
                  <option value="حبوب وسميد">حبوب وسميد</option>
                  <option value="فواكه جبلية">فواكه جبلية</option>
                  <option value="أعلاف وعسل">أعلاف وعسل</option>
                </select>
              </div>

              <div>
                <label htmlFor="prod-unit" className="block text-xs font-semibold text-sol-ink mb-1">
                  الوحدة
                </label>
                <select
                  id="prod-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
                >
                  <option value="كغ">كيلوغرام (كغ)</option>
                  <option value="لتر">لتر</option>
                  <option value="صندوق">صندوق</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-b2b" className="block text-xs font-semibold text-sol-ink mb-1">
                  سعر الجملة B2B (DZD)
                </label>
                <input
                  id="prod-b2b"
                  type="number"
                  min="1"
                  value={priceB2b}
                  onChange={(e) => setPriceB2b(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                />
              </div>

              <div>
                <label htmlFor="prod-b2c" className="block text-xs font-semibold text-sol-ink mb-1">
                  سعر التجزئة B2C (DZD)
                </label>
                <input
                  id="prod-b2c"
                  type="number"
                  min="1"
                  value={priceB2c}
                  onChange={(e) => setPriceB2c(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-qty" className="block text-xs font-semibold text-sol-ink mb-1">
                  الكمية المتاحة
                </label>
                <input
                  id="prod-qty"
                  type="number"
                  min="1"
                  value={availableQty}
                  onChange={(e) => setAvailableQty(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                />
              </div>

              <div>
                <label htmlFor="prod-min" className="block text-xs font-semibold text-sol-ink mb-1">
                  الحد الأدنى B2B
                </label>
                <input
                  id="prod-min"
                  type="number"
                  min="1"
                  value={minOrderB2b}
                  onChange={(e) => setMinOrderB2b(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="prod-date" className="block text-xs font-semibold text-sol-ink mb-1">
                  تاريخ الجني (جواز الطزاجة)
                </label>
                <input
                  id="prod-date"
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                />
              </div>

              <label className="min-h-[42px] flex items-center gap-2 text-xs font-medium text-sol-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPreorder}
                  onChange={(e) => setIsPreorder(e.target.checked)}
                  className="w-4 h-4 accent-sol-pine"
                />
                <span>متاح كحجز مسبق للفجر</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] px-5 py-2.5 bg-sol-pine hover:bg-sol-pine-deep text-white text-sm font-semibold rounded-[var(--sol-radius-control)] cursor-pointer"
            >
              {isOffline ? 'حفظ في طابور عدم الاتصال (FIFO)' : 'نشر المحصول في السوق'}
            </button>
          </form>
        </section>

        {/* Right Column: Inventory Control & Offline Sync Queue */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-4">
            <h2 className="text-lg font-bold text-sol-ink">
              إدارة مخزون المحاصيل (حماية الملكية RBAC)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-sm">
                <thead>
                  <tr className="border-b border-sol-border text-xs text-sol-muted">
                    <th className="py-2.5 font-semibold">المحصول والمنتج</th>
                    <th className="py-2.5 font-semibold">B2B (DZD)</th>
                    <th className="py-2.5 font-semibold">المتوفر</th>
                    <th className="py-2.5 font-semibold">تعديل سريع</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sol-border">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-sol-stone/60">
                      <td className="py-3 pl-3">
                        <p className="font-semibold text-sol-ink">{prod.nameAr}</p>
                        <p className="text-xs text-sol-muted">
                          {prod.producerName} · {prod.commune}
                        </p>
                      </td>
                      <td className="py-3 font-mono tabular-data text-sol-pine font-semibold">
                        {prod.priceB2b}
                      </td>
                      <td className="py-3 font-mono tabular-data font-semibold">
                        {prod.availableQty} {prod.unit}
                      </td>
                      <td className="py-3">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(prod, 10)}
                            aria-label={`زيادة مخزون ${prod.nameAr} بمقدار 10`}
                            className="min-h-[34px] px-2.5 py-1 bg-sol-emerald-tint text-sol-pine font-mono text-xs font-bold rounded cursor-pointer"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustStock(prod, -10)}
                            aria-label={`إنقاص مخزون ${prod.nameAr} بمقدار 10`}
                            className="min-h-[34px] px-2.5 py-1 bg-sol-stone border border-sol-border text-sol-ink font-mono text-xs font-bold rounded cursor-pointer"
                          >
                            -10
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-sol-ink">
                طابور المزامنة المحلي (SQLite sync_queue · FIFO)
              </h2>
              <span className="font-mono text-xs tabular-data text-sol-muted">
                {syncQueue.length} عمليات مسجلة
              </span>
            </div>
            {syncQueue.length === 0 ? (
              <p className="text-sm text-sol-muted">
                الطابور فارغ. فعّل «وضع عدم الاتصال» أعلاه لإضافة عمليات تُحفظ محلياً بمفاتيح
                Idempotency-Key.
              </p>
            ) : (
              <ul className="divide-y divide-sol-border border border-sol-border rounded-[var(--sol-radius-control)]">
                {syncQueue.map((item) => (
                  <li key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-semibold text-sol-ink">{item.summary}</p>
                      <p className="font-mono tabular-data text-sol-muted">
                        Idempotency-Key: {item.idempotencyKey}
                      </p>
                    </div>
                    <span
                      className={`font-mono font-bold whitespace-nowrap ${
                        item.status === 'SYNCED' ? 'text-sol-emerald' : 'text-sol-amber'
                      }`}
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
