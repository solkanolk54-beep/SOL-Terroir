import React, { useMemo, useState } from 'react';
import { MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  buildWhatsAppCartOrderUrl,
  buildWhatsAppOrderConfirmUrl,
  calculateOrderPricing,
  MILA_ZONES,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type DeliverySlot,
  type Order,
  type OrderType,
  type Product,
} from '../lib/domain';
import { QrCodeGraphic } from './QrCodeGraphic';

export interface CartEntry {
  product: Product;
  quantity: number;
}

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartEntry[];
  orderType: OrderType;
  buyerName?: string;
  onUpdateQty: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onSubmitOrder: (params: {
    daira: string;
    deliverySlot: DeliverySlot;
    paymentMethod: Order['paymentMethod'];
  }) => Promise<Order>;
  onWhatsAppConfirm?: (orderId: string) => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  orderType,
  buyerName,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
  onWhatsAppConfirm,
}) => {
  const [daira, setDaira] = useState<string>('ميلة المركز');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>('MORNING_06_09');
  const [paymentMethod, setPaymentMethod] = useState<Order['paymentMethod']>(
    orderType === 'B2B' ? 'B2B_INVOICE_15D' : 'COD_CASH'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const subtotal = useMemo(() => {
    return items.reduce((sum, entry) => {
      const price = orderType === 'B2B' ? entry.product.priceB2b : entry.product.priceB2c;
      return sum + Math.round(price * entry.quantity);
    }, 0);
  }, [items, orderType]);

  const avgDistanceKm = useMemo(() => {
    if (items.length === 0) return 0;
    return items[0].product.approxDistanceKm;
  }, [items]);

  const pricing = useMemo(() => {
    return calculateOrderPricing({
      subtotal,
      orderType,
      distanceKm: avgDistanceKm,
      deliverySlot,
    });
  }, [subtotal, orderType, avgDistanceKm, deliverySlot]);

  const cartWhatsAppUrl = useMemo(() => {
    if (items.length === 0) return '';
    return buildWhatsAppCartOrderUrl({
      buyerName,
      orderType,
      daira,
      deliverySlot,
      paymentMethod,
      items: items.map((entry) => ({
        nameAr: entry.product.nameAr,
        quantity: entry.quantity,
        unit: entry.product.unit,
        unitPrice: orderType === 'B2B' ? entry.product.priceB2b : entry.product.priceB2c,
      })),
      subtotal: pricing.subtotal,
      deliveryFee: pricing.deliveryFee,
      totalAmount: pricing.totalAmount,
    });
  }, [items, buyerName, orderType, daira, deliverySlot, paymentMethod, pricing]);

  if (!open) return null;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await onSubmitOrder({
        daira,
        deliverySlot,
        paymentMethod,
      });
      setConfirmedOrder(created);
    } catch (err) {
      setErrorMsg((err as Error).message || 'تعذر تأكيد الطلب.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="سلة الطلبات وإتمام الشراء"
    >
      <div className="w-full max-w-md bg-sol-linen h-full flex flex-col border-r border-sol-border overflow-hidden">
        <div className="p-5 border-b border-sol-border flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-sol-pine">سلة الطلبات والتسعير الفوري</h2>
            <p className="text-xs text-sol-muted">
              {orderType === 'B2B' ? 'طلب جملة B2B (عمولة 5%)' : 'طلب تجزئة B2C (عمولة 6%)'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setErrorMsg(null);
              onClose();
            }}
            aria-label="إغلاق سلة الطلبات"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-[var(--sol-radius-control)] border border-sol-border text-sol-ink hover:bg-sol-stone cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {confirmedOrder ? (
            <div className="space-y-5 bg-sol-emerald-tint border border-sol-emerald/30 rounded-[var(--sol-radius-card)] p-5 text-center">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-sol-emerald">تم تثبيت الطلب وقفل المخزون ذرياً</p>
                <h3 className="text-xl font-bold font-mono tabular-data text-sol-pine">
                  {confirmedOrder.orderNumber}
                </h3>
                <p className="text-xs text-sol-muted">
                  الدائرة: {confirmedOrder.daira} · الإجمالي:{' '}
                  <span dir="ltr" className="inline-block font-mono tabular-data font-bold text-sol-ink whitespace-nowrap">
                    {confirmedOrder.totalAmount.toLocaleString('en-US')} DZD
                  </span>
                </p>
              </div>

              <div className="flex justify-center">
                <QrCodeGraphic token={confirmedOrder.deliveryQrToken} size={140} />
              </div>

              <p className="text-xs text-sol-muted leading-relaxed">
                احتفظ برمز QR هذا ليقوم الموصّل المكلّف بمسحه عند التسليم لإغلاق الطلب.
              </p>

              <div className="space-y-2.5">
                <a
                  href={buildWhatsAppOrderConfirmUrl(confirmedOrder, 'CONFIRM')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void onWhatsAppConfirm?.(confirmedOrder.id);
                  }}
                  data-testid="whatsapp-confirm-receipt-link"
                  className="w-full min-h-[44px] px-4 py-2.5 bg-sol-emerald hover:bg-sol-pine text-white text-sm font-semibold rounded-[var(--sol-radius-control)] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  <span>تأكيد وإرسال الطلب عبر واتساب</span>
                  <span dir="ltr" className="font-mono text-xs tabular-data">
                    ({WHATSAPP_ORDER_PHONE_LOCAL})
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => setConfirmedOrder(null)}
                  className="w-full min-h-[42px] px-4 py-2 bg-sol-pine text-white text-sm font-semibold rounded-[var(--sol-radius-control)] cursor-pointer"
                >
                  بدء طلب جديد
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-base font-semibold text-sol-ink">سلة الطلبات فارغة حالياً</p>
              <p className="text-sm text-sol-muted">
                أضف محاصيل من السوق لحساب كلفة التوصيل الجبلية والعمولة تلقائياً.
              </p>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckout} className="space-y-5">
              {/* Items list */}
              <ul className="divide-y divide-sol-border border border-sol-border rounded-[var(--sol-radius-control)] bg-sol-stone/50">
                {items.map((entry) => {
                  const unitPrice =
                    orderType === 'B2B' ? entry.product.priceB2b : entry.product.priceB2c;
                  const minQty = orderType === 'B2B' ? entry.product.minOrderB2b : 1;
                  return (
                    <li key={entry.product.id} className="p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-sol-ink">
                            {entry.product.nameAr}
                          </p>
                          <p className="text-xs text-sol-muted font-mono tabular-data">
                            <span dir="ltr" className="inline-block whitespace-nowrap">
                              {unitPrice.toLocaleString('en-US')} DZD
                            </span>{' '}
                            / {entry.product.unit}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(entry.product.id)}
                          aria-label={`إزالة ${entry.product.nameAr}`}
                          className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-sol-danger hover:bg-sol-danger-tint rounded-lg cursor-pointer"
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center gap-2 bg-sol-linen border border-sol-border rounded-lg p-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(entry.product.id, Math.max(1, entry.quantity - 1))
                            }
                            aria-label={`إنقاص كمية ${entry.product.nameAr}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-sol-stone cursor-pointer"
                          >
                            <Minus size={14} aria-hidden="true" />
                          </button>
                          <span className="px-2 font-mono text-sm font-bold tabular-data">
                            {entry.quantity} {entry.product.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(entry.product.id, entry.quantity + 1)}
                            aria-label={`زيادة كمية ${entry.product.nameAr}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded hover:bg-sol-stone cursor-pointer"
                          >
                            <Plus size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <span dir="ltr" className="font-mono text-sm font-bold tabular-data text-sol-pine whitespace-nowrap">
                          {Math.round(unitPrice * entry.quantity).toLocaleString('en-US')} DZD
                        </span>
                      </div>
                      {orderType === 'B2B' && entry.quantity < minQty && (
                        <p className="text-xs text-sol-amber">
                          تنبيه B2B: الحد الأدنى للطلب {minQty} {entry.product.unit}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>

              {/* Delivery & Payment selectors */}
              <div className="space-y-3">
                <div>
                  <label htmlFor="checkout-daira" className="block text-xs font-semibold text-sol-ink mb-1">
                    دائرة التسليم (ولاية ميلة)
                  </label>
                  <select
                    id="checkout-daira"
                    value={daira}
                    onChange={(e) => setDaira(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
                  >
                    {MILA_ZONES.map((z) => (
                      <option key={z.id} value={z.daira}>
                        {z.daira} — {z.terrainNote}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="checkout-slot" className="block text-xs font-semibold text-sol-ink mb-1">
                    فترة التوصيل
                  </label>
                  <select
                    id="checkout-slot"
                    value={deliverySlot}
                    onChange={(e) => setDeliverySlot(e.target.value as DeliverySlot)}
                    className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
                  >
                    <option value="MORNING_06_09">توصيل الفجر المجمع (06:00 – 09:00)</option>
                    <option value="IMMEDIATE">توصيل مباشر فوري (معامل مسار سريع)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="checkout-pay" className="block text-xs font-semibold text-sol-ink mb-1">
                    وسيلة الدفع
                  </label>
                  <select
                    id="checkout-pay"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as Order['paymentMethod'])}
                    className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
                  >
                    <option value="COD_CASH">الدفع عند الاستلام (Cash on Delivery)</option>
                    <option value="CIB_EDAHABIA">البطاقة البنكية CIB / الذهبية</option>
                    <option value="B2B_INVOICE_15D">فاتورة مهنية B2B (أجل 15 يوماً)</option>
                  </select>
                </div>
              </div>

              {/* Pricing Breakdown */}
              <div className="bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] p-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-sol-muted">المجموع الفرعي للمحاصيل</span>
                  <span dir="ltr" className="font-mono tabular-data font-medium whitespace-nowrap shrink-0">
                    {pricing.subtotal.toLocaleString('en-US')} DZD
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-sol-muted">
                    رسوم التوصيل (تضاريس ×1.25، مقرب لأقرب 10 DZD)
                  </span>
                  <span dir="ltr" className="font-mono tabular-data font-medium whitespace-nowrap shrink-0">
                    {pricing.deliveryFee.toLocaleString('en-US')} DZD
                  </span>
                </div>
                <div className="flex justify-between gap-3 text-xs text-sol-walnut">
                  <span>
                    عمولة المنصة المحتسبة ({orderType === 'B2B' ? '5% B2B' : '6% B2C'})
                  </span>
                  <span dir="ltr" className="font-mono tabular-data whitespace-nowrap shrink-0">
                    {pricing.platformCommission.toLocaleString('en-US')} DZD
                  </span>
                </div>
                <div className="pt-2 border-t border-sol-border flex justify-between gap-3 font-bold text-base text-sol-pine">
                  <span>الإجمالي المستحق</span>
                  <span dir="ltr" className="font-mono tabular-data whitespace-nowrap shrink-0">
                    {pricing.totalAmount.toLocaleString('en-US')} DZD
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-sol-danger-tint border border-sol-danger/30 rounded-[var(--sol-radius-control)] text-xs text-sol-danger font-medium">
                  {errorMsg}
                </div>
              )}
            </form>
          )}
        </div>

        {!confirmedOrder && items.length > 0 && (
          <div className="p-5 border-t border-sol-border bg-sol-linen space-y-2.5">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full min-h-[46px] px-5 py-2.5 bg-sol-pine hover:bg-sol-pine-deep disabled:opacity-60 text-white text-sm font-semibold rounded-[var(--sol-radius-control)] transition-colors cursor-pointer"
            >
              {submitting ? 'جارٍ قفل المخزون وتوليد QR...' : 'تأكيد الطلب وإقفال المخزون'}
            </button>

            <a
              href={cartWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="whatsapp-send-cart-link"
              className="w-full min-h-[44px] px-4 py-2 bg-sol-emerald-tint hover:bg-sol-emerald/15 border border-sol-emerald/40 text-sol-pine text-xs font-semibold rounded-[var(--sol-radius-control)] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle size={15} className="text-sol-emerald" aria-hidden="true" />
              <span>إرسال وتلقي الطلب عبر واتساب الجزائر</span>
              <span dir="ltr" className="font-mono tabular-data font-bold">
                {WHATSAPP_ORDER_PHONE_LOCAL}
              </span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
