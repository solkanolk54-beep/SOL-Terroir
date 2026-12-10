import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { MONOREPO_BLUEPRINTS } from '../lib/blueprintSpecs';

export const ArchitectureView: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(MONOREPO_BLUEPRINTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeSpec =
    MONOREPO_BLUEPRINTS.find((b) => b.id === activeId) ?? MONOREPO_BLUEPRINTS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSpec.code);
      setCopiedId(activeSpec.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-6 space-y-2">
        <h1 className="text-2xl font-bold text-sol-pine">
          المعمارية الإنتاجية ومستودع الكود الموحد (Monorepo Blueprint)
        </h1>
        <p className="text-sm text-sol-muted max-w-3xl">
          ملفات التصميم التنفيذية لبيئة الإنتاج: مخطط PostgreSQL 16 + PostGIS 3.4، بوابة FastAPI
          بأقفال SELECT FOR UPDATE، محرك المزامنة FIFO في Flutter، وملفات Docker Compose المشفرة
          واختبارات Pytest الأمنية.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-3 space-y-1.5">
          {MONOREPO_BLUEPRINTS.map((spec) => (
            <button
              key={spec.id}
              type="button"
              onClick={() => setActiveId(spec.id)}
              className={`w-full text-right p-3.5 rounded-[var(--sol-radius-control)] border transition-colors cursor-pointer ${
                spec.id === activeSpec.id
                  ? 'bg-sol-emerald-tint border-sol-emerald text-sol-pine'
                  : 'bg-transparent border-transparent hover:bg-sol-stone text-sol-ink'
              }`}
            >
              <p dir="ltr" className="font-mono text-xs text-sol-walnut text-left truncate">
                {spec.path}
              </p>
              <p className="text-sm font-bold mt-1">{spec.titleAr}</p>
            </button>
          ))}
        </aside>

        <section className="lg:col-span-8 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] overflow-hidden">
          <div className="p-5 border-b border-sol-border flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-sol-pine">{activeSpec.titleAr}</h2>
              <p className="text-xs text-sol-muted">{activeSpec.summaryAr}</p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] px-3.5 py-1.5 inline-flex items-center gap-1.5 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-xs font-semibold text-sol-ink hover:bg-sol-emerald-tint cursor-pointer"
            >
              {copiedId === activeSpec.id ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>نسخ الشيفرة</span>
                </>
              )}
            </button>
          </div>
          <pre
            dir="ltr"
            className="p-5 bg-sol-pine-deep text-sol-stone font-mono text-xs leading-relaxed overflow-x-auto"
          >
            <code>{activeSpec.code}</code>
          </pre>
        </section>
      </div>
    </div>
  );
};
