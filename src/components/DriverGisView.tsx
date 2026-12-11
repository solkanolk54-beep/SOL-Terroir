import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, MessageCircle, Navigation, QrCode } from 'lucide-react';
import {
  buildWhatsAppOrderConfirmUrl,
  MILA_ZONES,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type BatchRouteResult,
  type DeliverySlot,
  type Order,
  type UserProfile,
} from '../lib/domain';

interface DriverGisViewProps {
  activeUser: UserProfile;
  zoneHub: string;
  deliverySlot: DeliverySlot;
  onZoneChange: (zone: string) => void;
  onSlotChange: (slot: DeliverySlot) => void;
  routeResult: BatchRouteResult | null;
  routeError: string | null;
  orders: Order[];
  onConfirmQr: (orderId: string, qrToken: string) => Promise<void>;
  onSwitchToDriver: () => void;
}

export const DriverGisView: React.FC<DriverGisViewProps> = ({
  activeUser,
  zoneHub,
  deliverySlot,
  onZoneChange,
  onSlotChange,
  routeResult,
  routeError,
  orders,
  onConfirmQr,
  onSwitchToDriver,
}) => {
  const [selectedStopSeq, setSelectedStopSeq] = useState<number | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [qrInput, setQrInput] = useState<string>('');
  const [qrFeedback, setQrFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [submittingQr, setSubmittingQr] = useState(false);

  const activeDeliverableOrders = useMemo(
    () => orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'),
    [orders]
  );

  const activeOrder = useMemo(
    () =>
      activeDeliverableOrders.find((o) => o.id === selectedOrderId) ??
      activeDeliverableOrders[0] ??
      null,
    [activeDeliverableOrders, selectedOrderId]
  );

  // Project Mila coordinates dynamically: zoom to active route stops when available so intra-daira markers stay cleanly separated
  const projectPoint = useMemo(() => {
    const stops = routeResult?.stops ?? [];
    let minLng = 5.88;
    let maxLng = 6.42;
    let minLat = 36.06;
    let maxLat = 36.49;

    if (stops.length > 1) {
      const lats = stops.map((s) => s.lat);
      const lngs = stops.map((s) => s.lng);
      const padLat = Math.max(0.012, (Math.max(...lats) - Math.min(...lats)) * 0.45);
      const padLng = Math.max(0.016, (Math.max(...lngs) - Math.min(...lngs)) * 0.45);
      minLat = Math.min(...lats) - padLat;
      maxLat = Math.max(...lats) + padLat;
      minLng = Math.min(...lngs) - padLng;
      maxLng = Math.max(...lngs) + padLng;
    }

    return (lat: number, lng: number) => {
      const x = 56 + ((lng - minLng) / (maxLng - minLng)) * (640 - 112);
      const y = 312 - ((lat - minLat) / (maxLat - minLat)) * (360 - 88);
      return { x, y };
    };
  }, [routeResult]);

  const handleQrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setQrFeedback(null);
    setSubmittingQr(true);
    try {
      await onConfirmQr(activeOrder.id, qrInput);
      setQrFeedback({
        ok: true,
        msg: `تم تأكيد تسليم الطلب ${activeOrder.orderNumber} وإغلاقه رسمياً في سجل التدقيق.`,
      });
      setQrInput('');
    } catch (err) {
      setQrFeedback({ ok: false, msg: (err as Error).message });
    } finally {
      setSubmittingQr(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Controls */}
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-sol-pine">
            التوجيه الجغرافي (GIS) وتأكيد التسليم QR
          </h1>
          <p className="text-sm text-sol-muted">
            تجميع المسارات بخوارزمية الجار الأقرب: استلام الفلاحين أولاً ثم التسليم للمشترين.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="gis-zone" className="sr-only">
              اختر محور الدائرة
            </label>
            <select
              id="gis-zone"
              value={zoneHub}
              onChange={(e) => onZoneChange(e.target.value)}
              className="min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
            >
              {MILA_ZONES.map((z) => (
                <option key={z.id} value={z.daira}>
                  محور {z.daira}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="gis-slot" className="sr-only">
              اختر الفترة
            </label>
            <select
              id="gis-slot"
              value={deliverySlot}
              onChange={(e) => onSlotChange(e.target.value as DeliverySlot)}
              className="min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm"
            >
              <option value="MORNING_06_09">الفترة الصباحية 06:00–09:00</option>
              <option value="IMMEDIATE">التوصيل الفوري</option>
            </select>
          </div>
        </div>
      </section>

      {/* GIS Privacy RBAC Guard Notice if not DRIVER/ADMIN */}
      {routeError ? (
        <section className="bg-sol-amber-tint border border-sol-amber/40 rounded-[var(--sol-radius-card)] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Lock size={20} className="text-sol-amber shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-sol-ink">
                حجب الإحداثيات الجغرافية الدقيقة (RBAC Privacy Guard)
              </h2>
              <p className="text-sm text-sol-ink">{routeError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToDriver}
            className="min-h-[42px] px-5 py-2 bg-sol-pine hover:bg-sol-pine-deep text-white text-sm font-semibold rounded-[var(--sol-radius-control)] cursor-pointer"
          >
            التبديل إلى حساب الموصّل المكلّف (كريم منصوري — DRIVER)
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left/Top: Mila GIS Interactive Schematic Map */}
          <section className="lg:col-span-7 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Navigation size={18} className="text-sol-telemetry" aria-hidden="true" />
                <h2 className="text-base font-bold text-sol-ink">
                  خريطة المسار الدائري — دائرة {routeResult?.zoneHub ?? zoneHub}
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs text-sol-muted font-mono tabular-data">
                <span>المسافة الفعلية: {routeResult?.totalEffectiveKm ?? 0} كم (×1.25)</span>
                <span>الزمن التقديري: {routeResult?.estimatedMinutes ?? 0} د</span>
              </div>
            </div>

            {/* Topographic Mila SVG Map */}
            <div className="bg-sol-pine-deep border border-sol-pine rounded-[var(--sol-radius-control)] overflow-hidden">
              <svg
                viewBox="0 0 640 360"
                className="w-full h-auto block"
                role="img"
                aria-label="خريطة مسار التوصيل المجمع في ولاية ميلة"
                data-testid="mila-gis-map"
              >
                <defs>
                  <radialGradient id="gis-terrain-glow" cx="50%" cy="50%" r="60%">
                    <stop offset="0%" stopColor="#1E6B43" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0B2217" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect x="0" y="0" width="640" height="360" fill="url(#gis-terrain-glow)" />

                {/* Fine coordinate graticule */}
                <g stroke="#1E6B43" strokeOpacity="0.28" strokeWidth="1">
                  <line x1="0" y1="90" x2="640" y2="90" />
                  <line x1="0" y1="180" x2="640" y2="180" />
                  <line x1="0" y1="270" x2="640" y2="270" />
                  <line x1="160" y1="0" x2="160" y2="360" />
                  <line x1="320" y1="0" x2="320" y2="360" />
                  <line x1="480" y1="0" x2="480" y2="360" />
                </g>

                {/* Topographic contour rings */}
                <ellipse cx="320" cy="180" rx="230" ry="125" fill="none" stroke="#C89D6C" strokeOpacity="0.14" strokeWidth="1" />
                <ellipse cx="320" cy="180" rx="145" ry="78" fill="none" stroke="#C89D6C" strokeOpacity="0.18" strokeWidth="1" />

                {/* Reference Mila Dairas visible inside current frame */}
                {MILA_ZONES.map((z) => {
                  const pt = projectPoint(z.hubPoint.lat, z.hubPoint.lng);
                  if (pt.x < 24 || pt.x > 616 || pt.y < 24 || pt.y > 336) return null;
                  return (
                    <g key={z.id}>
                      <circle cx={pt.x} cy={pt.y} r="3" fill="#F6F5F0" opacity="0.45" />
                      <text
                        x={pt.x}
                        y={pt.y + 26}
                        textAnchor="middle"
                        fill="#E5E2D9"
                        fontSize="11"
                        fontWeight="600"
                        opacity="0.85"
                      >
                        {z.commune}
                      </text>
                    </g>
                  );
                })}

                {/* Active Batch Route Polyline */}
                {routeResult && routeResult.stops.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#C89D6C"
                    strokeWidth="2.8"
                    strokeDasharray="7 4"
                    points={routeResult.stops
                      .map((s) => {
                        const p = projectPoint(s.lat, s.lng);
                        return `${p.x},${p.y}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* Route Stop Markers */}
                {routeResult?.stops.map((stop) => {
                  const p = projectPoint(stop.lat, stop.lng);
                  const fill =
                    stop.stopType === 'HUB_DEPOT'
                      ? '#1E6B43'
                      : stop.stopType === 'PICKUP_FARMER'
                      ? '#C89D6C'
                      : '#0F4C5C';
                  const isSelected = selectedStopSeq === stop.sequence;
                  return (
                    <g
                      key={stop.sequence}
                      className="cursor-pointer"
                      onClick={() => setSelectedStopSeq(stop.sequence)}
                    >
                      {isSelected && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="20"
                          fill="none"
                          stroke="#F6F5F0"
                          strokeOpacity="0.55"
                          strokeWidth="1.5"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isSelected ? 15 : 13}
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={p.x}
                        y={p.y + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {stop.sequence}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Map Legend & Driver Earning Summary */}
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs pt-1">
              <div className="flex flex-wrap items-center gap-4 text-sol-muted">
                <span>1: مركز الانطلاق (#1E6B43)</span>
                <span aria-hidden="true">·</span>
                <span className="text-sol-walnut font-semibold">نقاط استلام الفلاحين (#C89D6C)</span>
                <span aria-hidden="true">·</span>
                <span className="text-sol-telemetry font-semibold">نقاط تسليم المشترين (#0F4C5C)</span>
              </div>
              <div className="font-bold text-sol-pine">
                عائد الموصّل المتوقع:{' '}
                <span dir="ltr" className="font-mono tabular-data inline-block">
                  {(routeResult?.totalDriverEarningDzd ?? 0).toLocaleString('en-US')} DZD
                </span>
              </div>
            </div>

            {/* Ordered Stop Manifest */}
            <div className="space-y-2 pt-2">
              <h3 className="text-sm font-bold text-sol-ink">تسلسل المحطات (Nearest Neighbor)</h3>
              {routeResult && routeResult.stops.length <= 1 ? (
                <p className="text-sm text-sol-muted">
                  لا توجد طلبات نشطة في هذا المحور حالياً. جرّب محور «فرجيوة» أو «ميلة المركز» أو «شلغوم العيد».
                </p>
              ) : (
                <ol className="divide-y divide-sol-border border border-sol-border rounded-[var(--sol-radius-control)]">
                  {routeResult?.stops.map((stop) => (
                    <li
                      key={stop.sequence}
                      className={`p-3 flex items-start justify-between gap-3 text-xs ${
                        selectedStopSeq === stop.sequence ? 'bg-sol-telemetry-tint' : 'bg-sol-linen'
                      }`}
                    >
                      <div className="space-y-1">
                        <p className="font-bold text-sol-ink">
                          <span className="font-mono tabular-data ml-1.5">#{stop.sequence}</span>
                          {stop.label} ({stop.commune})
                        </p>
                        <p className="text-sol-muted">
                          {stop.stopType === 'HUB_DEPOT'
                            ? 'انطلاق'
                            : stop.stopType === 'PICKUP_FARMER'
                            ? 'استلام من المزرعة'
                            : 'تسليم للمشتري'}{' '}
                          · {stop.itemsSummary}
                        </p>
                        <p className="font-mono tabular-data text-sol-telemetry">
                          GIS: {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                        </p>
                      </div>
                      <span className="font-mono tabular-data text-sol-muted whitespace-nowrap">
                        +{stop.effectiveKm} كم
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>

          {/* Right Column: QR Handshake Confirmation Terminal */}
          <section className="lg:col-span-5 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-5">
            <div className="flex items-center gap-2">
              <QrCode size={18} className="text-sol-pine" aria-hidden="true" />
              <h2 className="text-lg font-bold text-sol-pine">
                تأكيد التسليم المزدوج (QR Handshake)
              </h2>
            </div>

            <p className="text-xs text-sol-muted leading-relaxed">
              عند وصول الشاحنة إلى المشتري، يمسح الموصّل رمز QR المعروض لدى الزبون لتوثيق
              التسليم وإغلاق الطلب. لا يُسمح لغير حساب DRIVER بتمرير هذه العملية.
            </p>

            {activeDeliverableOrders.length === 0 ? (
              <div className="p-6 bg-sol-emerald-tint border border-sol-emerald/30 rounded-[var(--sol-radius-control)] text-center space-y-2">
                <CheckCircle2 size={24} className="text-sol-emerald mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-sol-pine">
                  جميع الطلبات النشطة تم تسليمها بنجاح!
                </p>
              </div>
            ) : (
              <form onSubmit={handleQrSubmit} className="space-y-4">
                <div>
                  <label htmlFor="qr-order-select" className="block text-xs font-semibold text-sol-ink mb-1">
                    اختر الطلب المراد تسليمه
                  </label>
                  <select
                    id="qr-order-select"
                    value={activeOrder?.id ?? ''}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm font-mono tabular-data"
                  >
                    {activeDeliverableOrders.map((ord) => (
                      <option key={ord.id} value={ord.id}>
                        {ord.orderNumber} — {ord.buyerName} ({ord.daira})
                      </option>
                    ))}
                  </select>
                </div>

                {activeOrder && (
                  <div className="p-3.5 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-sol-muted">المستلم:</span>
                      <span className="font-semibold text-sol-ink">{activeOrder.buyerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sol-muted">المبلغ الإجمالي:</span>
                      <span className="font-mono tabular-data font-bold text-sol-pine">
                        {activeOrder.totalAmount.toLocaleString('en-US')} DZD
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-1 border-t border-sol-border">
                      <span className="text-sol-muted">رمز QR لدى المشتري (للمعاينة):</span>
                      <button
                        type="button"
                        onClick={() => setQrInput(activeOrder.deliveryQrToken)}
                        className="font-mono tabular-data text-sol-telemetry underline cursor-pointer"
                      >
                        تعبئة {activeOrder.deliveryQrToken}
                      </button>
                    </div>
                    <div className="pt-2 border-t border-sol-border flex items-center justify-between gap-2">
                      <span className="text-sol-muted">تأكيد وتنسيق التسليم:</span>
                      <a
                        href={buildWhatsAppOrderConfirmUrl(activeOrder, 'CONFIRM')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sol-emerald font-semibold hover:underline"
                      >
                        <MessageCircle size={13} aria-hidden="true" />
                        <span>واتساب</span>
                        <span dir="ltr" className="font-mono tabular-data">
                          {WHATSAPP_ORDER_PHONE_LOCAL}
                        </span>
                      </a>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="qr-token-input" className="block text-xs font-semibold text-sol-ink mb-1">
                    رمز التحقق الممسوح (delivery_qr_token)
                  </label>
                  <input
                    id="qr-token-input"
                    type="text"
                    dir="ltr"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="SOL-QR-..."
                    className="w-full min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] font-mono text-sm tabular-data"
                  />
                </div>

                {qrFeedback && (
                  <div
                    role="status"
                    className={`p-3 rounded-[var(--sol-radius-control)] border text-xs font-medium ${
                      qrFeedback.ok
                        ? 'bg-sol-emerald-tint border-sol-emerald/40 text-sol-pine'
                        : 'bg-sol-danger-tint border-sol-danger/40 text-sol-danger'
                    }`}
                  >
                    {qrFeedback.msg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingQr || !qrInput.trim()}
                  className="w-full min-h-[44px] px-5 py-2.5 bg-sol-pine hover:bg-sol-pine-deep disabled:bg-sol-border disabled:text-sol-muted text-white text-sm font-semibold rounded-[var(--sol-radius-control)] cursor-pointer disabled:cursor-not-allowed"
                >
                  {submittingQr ? 'جارٍ التحقق...' : 'تأكيد التسليم بمسح QR'}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
