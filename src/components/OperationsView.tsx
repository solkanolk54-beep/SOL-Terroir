import React, { useMemo, useState } from 'react';
import { MessageCircle, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  buildWhatsAppOrderConfirmUrl,
  WHATSAPP_ORDER_PHONE_LOCAL,
  type AuditLogEntry,
  type Order,
} from '../lib/domain';
import { QrCodeGraphic } from './QrCodeGraphic';

interface OperationsViewProps {
  orders: Order[];
  auditLogs: AuditLogEntry[];
  onTestRateLimit: () => Promise<{ status: number; message: string }>;
  onWhatsAppConfirm: (orderId: string) => Promise<void>;
}

export const OperationsView: React.FC<OperationsViewProps> = ({
  orders,
  auditLogs,
  onTestRateLimit,
  onWhatsAppConfirm,
}) => {
  const [selectedOrderForQr, setSelectedOrderForQr] = useState<Order | null>(null);
  const [rateTestResult, setRateTestResult] = useState<string | null>(null);
  const [testingRate, setTestingRate] = useState(false);

  const stats = useMemo(() => {
    const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const totalCommission = orders.reduce((s, o) => s + o.platformCommission, 0);
    const deliveredCount = orders.filter((o) => o.status === 'DELIVERED').length;
    return {
      ordersCount: orders.length,
      deliveredCount,
      totalRevenue,
      totalCommission,
    };
  }, [orders]);

  const handleRateLimitProbe = async () => {
    setTestingRate(true);
    setRateTestResult(null);
    try {
      const res = await onTestRateLimit();
      setRateTestResult(`HTTP ${res.status}: ${res.message}`);
    } finally {
      setTestingRate(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-sol-pine">
              مركز العمليات والتدقيق الأمني (Operations & Immutable Audit)
            </h1>
            <p className="text-sm text-sol-muted">
              مراقبة الطلبات، العمولات الآلية، واختبار ضوابط الحماية من هجمات التخمين وتزوير الصلاحيات.
            </p>
          </div>
          <button
            type="button"
            disabled={testingRate}
            onClick={handleRateLimitProbe}
            className="min-h-[42px] px-4 py-2 inline-flex items-center gap-2 bg-sol-telemetry text-white text-xs font-semibold rounded-[var(--sol-radius-control)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldAlert size={15} aria-hidden="true" />
            <span>اختبار Rate Limiting للدخول (5/دقيقة)</span>
          </button>
        </div>

        {rateTestResult && (
          <div className="p-3 bg-sol-telemetry-tint border border-sol-telemetry/30 rounded-[var(--sol-radius-control)] font-mono text-xs text-sol-telemetry">
            {rateTestResult}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 border border-sol-border rounded-[var(--sol-radius-control)] bg-sol-stone/40 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-sol-border">
          <div className="p-4">
            <p className="text-xs text-sol-muted">إجمالي الطلبات المسجلة</p>
            <p className="text-2xl font-bold font-mono tabular-data text-sol-pine mt-1">
              {stats.ordersCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-sol-muted">الطلبات المُسلّمة بـ QR</p>
            <p className="text-2xl font-bold font-mono tabular-data text-sol-emerald mt-1">
              {stats.deliveredCount}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-sol-muted">حجم التداول (GMV)</p>
            <p dir="ltr" className="text-2xl font-bold font-mono tabular-data text-sol-ink mt-1 text-right">
              {stats.totalRevenue.toLocaleString('en-US')} DZD
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-sol-muted">إيراد عمولة المنصة (5%/6%)</p>
            <p dir="ltr" className="text-2xl font-bold font-mono tabular-data text-sol-walnut mt-1 text-right">
              {stats.totalCommission.toLocaleString('en-US')} DZD
            </p>
          </div>
        </div>
      </section>

      {/* Orders Ledger */}
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-4">
        <h2 className="text-lg font-bold text-sol-ink">دفتر الطلبات وحالة التسليم</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-sm">
            <thead>
              <tr className="border-b border-sol-border text-xs text-sol-muted">
                <th className="py-2.5 font-semibold">رقم الطلب</th>
                <th className="py-2.5 font-semibold">المشتري والدائرة</th>
                <th className="py-2.5 font-semibold">النوع</th>
                <th className="py-2.5 font-semibold">العمولة</th>
                <th className="py-2.5 font-semibold">التوصيل</th>
                <th className="py-2.5 font-semibold">الإجمالي</th>
                <th className="py-2.5 font-semibold">الحالة</th>
                <th className="py-2.5 font-semibold">QR وواتساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sol-border">
              {orders.map((ord) => (
                <tr key={ord.id} className="hover:bg-sol-stone/60">
                  <td className="py-3 font-mono tabular-data font-bold text-sol-pine">
                    {ord.orderNumber}
                  </td>
                  <td className="py-3">
                    <p className="font-semibold text-sol-ink">{ord.buyerName}</p>
                    <p className="text-xs text-sol-muted">{ord.daira}</p>
                  </td>
                  <td className="py-3 font-mono text-xs">{ord.orderType}</td>
                  <td className="py-3 font-mono tabular-data text-sol-walnut">
                    <span dir="ltr" className="inline-block">
                      {ord.platformCommission.toLocaleString('en-US')} DZD
                    </span>
                  </td>
                  <td className="py-3 font-mono tabular-data text-sol-telemetry">
                    <span dir="ltr" className="inline-block">
                      {ord.deliveryFee.toLocaleString('en-US')} DZD
                    </span>
                  </td>
                  <td className="py-3 font-mono tabular-data font-bold">
                    <span dir="ltr" className="inline-block">
                      {ord.totalAmount.toLocaleString('en-US')} DZD
                    </span>
                  </td>
                  <td className="py-3 font-mono text-xs font-bold">
                    <span
                      className={
                        ord.status === 'DELIVERED'
                          ? 'text-sol-emerald'
                          : ord.status === 'CANCELLED'
                          ? 'text-sol-danger'
                          : 'text-sol-amber'
                      }
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedOrderForQr(selectedOrderForQr?.id === ord.id ? null : ord)
                        }
                        className="min-h-[34px] px-3 py-1 bg-sol-stone border border-sol-border rounded text-xs font-medium text-sol-pine hover:bg-sol-emerald-tint cursor-pointer"
                      >
                        عرض QR
                      </button>
                      {ord.status !== 'CANCELLED' && (
                        <a
                          href={buildWhatsAppOrderConfirmUrl(ord, 'CONFIRM')}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            void onWhatsAppConfirm(ord.id);
                          }}
                          data-testid={`whatsapp-confirm-${ord.orderNumber}`}
                          className="min-h-[34px] px-3 py-1 bg-sol-emerald-tint border border-sol-emerald/40 rounded text-xs font-semibold text-sol-pine hover:bg-sol-emerald/15 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MessageCircle size={13} className="text-sol-emerald" aria-hidden="true" />
                          <span>تأكيد واتساب</span>
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedOrderForQr && (
          <div className="mt-4 p-5 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm font-bold text-sol-pine">
                بطاقة تسليم الطلب {selectedOrderForQr.orderNumber}
              </p>
              <p className="text-xs text-sol-muted">
                المشتري: {selectedOrderForQr.buyerName} · الدفع: {selectedOrderForQr.paymentMethod}
              </p>
              <p className="text-xs text-sol-walnut">
                يعرض المشتري هذا الرمز للموصّل عند الوصول لإتمام المطابقة المزدوجة.
              </p>
              {selectedOrderForQr.status !== 'CANCELLED' && (
                <a
                  href={buildWhatsAppOrderConfirmUrl(selectedOrderForQr, 'CONFIRM')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void onWhatsAppConfirm(selectedOrderForQr.id);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 bg-sol-emerald text-white text-xs font-semibold rounded-[var(--sol-radius-control)] hover:bg-sol-pine transition-colors"
                >
                  <MessageCircle size={14} aria-hidden="true" />
                  <span>إرسال وتأكيد عبر واتساب</span>
                  <span dir="ltr" className="font-mono tabular-data">
                    {WHATSAPP_ORDER_PHONE_LOCAL}
                  </span>
                </a>
              )}
            </div>
            <QrCodeGraphic token={selectedOrderForQr.deliveryQrToken} size={116} />
          </div>
        )}
      </section>

      {/* Immutable Audit Log */}
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-sol-emerald" aria-hidden="true" />
          <h2 className="text-lg font-bold text-sol-ink">
            سجل التدقيق غير القابل للتعديل (Immutable Audit Log)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-sol-border text-sol-muted">
                <th className="py-2 font-semibold">الوقت</th>
                <th className="py-2 font-semibold">الحدث</th>
                <th className="py-2 font-semibold">الفاعل والدور</th>
                <th className="py-2 font-semibold">الهدف</th>
                <th className="py-2 font-semibold">التفاصيل</th>
                <th className="py-2 font-semibold">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sol-border">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-sol-stone/60">
                  <td className="py-2.5 font-mono tabular-data text-sol-muted whitespace-nowrap">
                    {log.timestamp.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="py-2.5 font-mono font-bold text-sol-pine">{log.action}</td>
                  <td className="py-2.5">
                    {log.actorName} <span className="font-mono text-sol-muted">({log.actorRole})</span>
                  </td>
                  <td className="py-2.5 font-mono tabular-data">{log.targetId}</td>
                  <td className="py-2.5 text-sol-ink">{log.details}</td>
                  <td className="py-2.5 font-mono tabular-data text-sol-muted">{log.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
