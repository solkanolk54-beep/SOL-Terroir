import React, { useMemo, useState } from 'react';
import { Plus, Search, Sprout } from 'lucide-react';
import { MILA_ZONES, type OrderType, type Product, type ProductCategory } from '../lib/domain';

interface MarketplaceViewProps {
  products: Product[];
  orderType: OrderType;
  onOrderTypeChange: (next: OrderType) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onNavigateToDriver: () => void;
}

const CATEGORIES: Array<'الكل' | ProductCategory> = [
  'الكل',
  'زيوت وزيتون',
  'خضر موسمية',
  'حبوب وسميد',
  'فواكه جبلية',
  'أعلاف وعسل',
];

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  products,
  orderType,
  onOrderTypeChange,
  onAddToCart,
  onNavigateToDriver,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'الكل' | ProductCategory>('الكل');
  const [selectedDaira, setSelectedDaira] = useState<string>('الكل');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'الكل' && p.category !== selectedCategory) return false;
      if (selectedDaira !== 'الكل' && p.daira !== selectedDaira) return false;
      if (
        q &&
        !p.nameAr.toLowerCase().includes(q) &&
        !p.commune.toLowerCase().includes(q) &&
        !p.farmName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, selectedDaira, searchQuery]);

  const scrollToCatalog = () => {
    const el = document.getElementById('sol-catalog-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-10">
      {/* Split Hero: 2 columns items-stretch */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] overflow-hidden shadow-[var(--sol-shadow-card)]">
        <div className="lg:col-span-6 p-7 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-sol-walnut tracking-normal">
              ولاية ميلة · سلاسل إمداد قصيرة B2B و B2C · جواز الطزاجة الموثق
            </p>
            <h1
              className="text-3xl lg:text-4xl font-bold text-sol-pine leading-tight max-w-xl"
              style={{ textWrap: 'balance' }}
            >
              من بساتين فرجيوة وسهول شلغوم العيد إلى مطبخك مباشرة
            </h1>
            <p className="text-base text-sol-muted leading-relaxed max-w-xl">
              تربط منظومة سول تيروار فلاحي ولاية ميلة مباشرة بالمطاعم والتجار والمستهلكين عبر
              مسارات توصيل مبردة مجمعة جغرافياً، مع تسعير شفاف وحماية ذرية للمخزون وتأكيد تسليم
              رقمي عبر رمز QR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="min-h-[44px] px-6 py-2.5 bg-sol-pine hover:bg-sol-pine-deep text-sol-linen text-sm font-semibold rounded-[var(--sol-radius-control)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              استعراض المحاصيل الطازجة
            </button>
            <button
              type="button"
              onClick={onNavigateToDriver}
              className="min-h-[44px] px-5 py-2.5 bg-sol-oak-tint hover:bg-sol-border text-sol-walnut text-sm font-semibold rounded-[var(--sol-radius-control)] border border-sol-border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              خريطة المسارات المجمعة
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-full bg-sol-pine">
          <img
            src="/src/assets/images/hero_mila_terroir_1796944264017.jpg"
            alt="بساتين الزيتون والمدرجات الزراعية في ولاية ميلة مع صناديق الجني الطازجة"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-6">
            <div className="text-white space-y-1">
              <p dir="ltr" className="text-xs font-mono tabular-data text-sol-oak text-right">
                36.4503° N, 6.2644° E · WILAYA DE MILA
              </p>
              <p className="text-sm font-medium">
                جني الفجر المجمع 06:00–09:00 عبر 6 دوائر محورية بدون وسطاء
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column KPI strip below hero */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-5">
        <div className="space-y-1">
          <p className="text-xs text-sol-muted">نسبة العمولة الموحدة</p>
          <p dir="ltr" className="text-lg sm:text-xl font-bold font-mono tabular-data text-sol-pine text-right">
            5% B2B / 6% B2C
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-sol-muted">معامل تضاريس طرق ميلة</p>
          <p dir="ltr" className="text-lg sm:text-xl font-bold font-mono tabular-data text-sol-telemetry text-right">
            ×1.25 Haversine
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-sol-muted">نافذة الجني والتوزيع الصباحي</p>
          <p dir="ltr" className="text-lg sm:text-xl font-bold font-mono tabular-data text-sol-walnut text-right">
            06:00 – 09:00
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-sol-muted">حماية المخزون والخصوصية</p>
          <p dir="ltr" className="text-lg sm:text-xl font-bold font-mono tabular-data text-sol-emerald text-right">
            FOR UPDATE · GIS Mask
          </p>
        </div>
      </section>

      {/* Catalog Workspace Bar */}
      <section id="sol-catalog-section" className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-5">
          {/* Segmented Order Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <span className="text-sm font-semibold text-sol-ink whitespace-nowrap">نمط التسعير والطلب:</span>
            <div className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)]">
              <button
                type="button"
                onClick={() => onOrderTypeChange('B2B')}
                className={`min-h-[40px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  orderType === 'B2B'
                    ? 'bg-sol-pine text-white'
                    : 'text-sol-muted hover:text-sol-ink'
                }`}
              >
                جملة المطاعم (B2B · 5%)
              </button>
              <button
                type="button"
                onClick={() => onOrderTypeChange('B2C')}
                className={`min-h-[40px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  orderType === 'B2C'
                    ? 'bg-sol-pine text-white'
                    : 'text-sol-muted hover:text-sol-ink'
                }`}
              >
                تجزئة العائلات (B2C · 6%)
              </button>
            </div>
          </div>

          {/* Search & Daira Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0 sm:min-w-[260px]">
              <label htmlFor="catalog-search" className="sr-only">
                ابحث عن منتج أو بلدية
              </label>
              <Search
                size={16}
                aria-hidden="true"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sol-muted pointer-events-none"
              />
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن محصول، مزرعة أو بلدية..."
                className="w-full min-h-[42px] pr-9 pl-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm text-sol-ink placeholder:text-sol-muted focus:outline-none focus:border-sol-pine"
              />
            </div>

            <div>
              <label htmlFor="daira-filter" className="sr-only">
                تصفية حسب الدائرة
              </label>
              <select
                id="daira-filter"
                value={selectedDaira}
                onChange={(e) => setSelectedDaira(e.target.value)}
                className="w-full sm:w-auto min-h-[42px] px-3 py-2 bg-sol-stone border border-sol-border rounded-[var(--sol-radius-control)] text-sm text-sol-ink focus:outline-none focus:border-sol-pine"
              >
                <option value="الكل">كل دوائر ولاية ميلة</option>
                {MILA_ZONES.map((z) => (
                  <option key={z.id} value={z.daira}>
                    دائرة {z.daira}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-4 py-1.5 text-sm font-medium rounded-[var(--sol-radius-control)] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-sol-emerald-tint border-sol-emerald text-sol-pine font-semibold'
                  : 'bg-sol-linen border-sol-border text-sol-muted hover:text-sol-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] p-12 text-center space-y-3">
            <p className="text-base font-semibold text-sol-ink">
              لا توجد محاصيل مطابقة لمعايير البحث الحالية.
            </p>
            <p className="text-sm text-sol-muted">
              جرّب إزالة فلتر الدائرة أو عرض جميع الأصناف الموسمية.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('الكل');
                setSelectedDaira('الكل');
                setSearchQuery('');
              }}
              className="min-h-[42px] px-5 py-2 bg-sol-pine text-white text-sm font-medium rounded-[var(--sol-radius-control)] cursor-pointer"
            >
              إعادة ضبط المرشحات
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const activePrice = orderType === 'B2B' ? product.priceB2b : product.priceB2c;
              const defaultAddQty = orderType === 'B2B' ? product.minOrderB2b : 2;
              const isOut = product.availableQty <= 0 || product.status === 'OUT_OF_STOCK';
              const showFallbackVisual = !product.imageUrl || failedImages[product.id];

              return (
                <article
                  key={product.id}
                  className="flex flex-col bg-sol-linen border border-sol-border rounded-[var(--sol-radius-card)] overflow-hidden shadow-[var(--sol-shadow-card)] transition-transform duration-150 hover:-translate-y-0.5"
                >
                  {/* 4:3 Visual Header */}
                  <div className="aspect-[4/3] w-full bg-sol-oak-tint overflow-hidden border-b border-sol-border">
                    {!showFallbackVisual ? (
                      <img
                        src={product.imageUrl}
                        alt={product.nameAr}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full p-6 flex flex-col justify-between bg-gradient-to-br from-sol-oak-tint via-sol-stone to-sol-emerald-tint">
                        <div className="flex items-center justify-between text-xs text-sol-walnut font-mono tabular-data">
                          <span>TERROIR MILA · 43</span>
                          <span>{product.harvestDate}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-2 text-center">
                          <Sprout size={34} className="text-sol-pine" aria-hidden="true" />
                          <span className="text-sm font-semibold text-sol-pine">
                            {product.farmName}
                          </span>
                        </div>
                        <div className="text-xs text-sol-muted text-center">
                          {product.category} · بلدية {product.commune}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Body: Clean Unboxed Metadata */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <p className="text-xs text-sol-muted flex flex-wrap items-center gap-1.5">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>بلدية {product.commune}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-data">~{product.approxDistanceKm} كم</span>
                      </p>

                      <h3 className="text-base font-bold text-sol-ink leading-snug">
                        {product.nameAr}
                      </h3>

                      <p className="text-xs text-sol-walnut">
                        المنتج: {product.farmName} ({product.producerName})
                      </p>

                      {/* Freshness Passport & Stock Line */}
                      <div className="pt-2 border-t border-sol-border flex items-center justify-between text-xs">
                        <span className="text-sol-muted">
                          جواز الطزاجة:{' '}
                          <span className="font-mono tabular-data text-sol-ink font-medium">
                            {product.harvestDate}
                          </span>
                          {product.isPreorder ? ' (حجز للفجر)' : ''}
                        </span>
                        <span
                          className={`font-mono tabular-data font-semibold ${
                            isOut
                              ? 'text-sol-danger'
                              : product.status === 'LOW_STOCK'
                              ? 'text-sol-amber'
                              : 'text-sol-emerald'
                          }`}
                        >
                          {isOut ? 'نفد المخزون' : `متاح ${product.availableQty} ${product.unit}`}
                        </span>
                      </div>
                    </div>

                    {/* Price Baseline & Primary Action */}
                    <div className="pt-3 border-t border-sol-border flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-sol-muted">
                          {orderType === 'B2B'
                            ? `سعر الجملة (أدنى طلب ${product.minOrderB2b} ${product.unit})`
                            : 'سعر التجزئة المباشر'}
                        </p>
                        <p className="text-lg font-bold font-mono tabular-data text-sol-pine">
                          {activePrice.toLocaleString('en-US')} DZD
                          <span className="text-xs font-sans font-normal text-sol-muted">
                            {' '}
                            / {product.unit}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isOut}
                        onClick={() => onAddToCart(product, Math.min(defaultAddQty, product.availableQty))}
                        aria-label={`أضف ${product.nameAr} إلى السلة`}
                        className="min-h-[42px] px-4 py-2 inline-flex items-center gap-1.5 bg-sol-pine hover:bg-sol-pine-deep disabled:bg-sol-border disabled:text-sol-muted text-white text-xs font-semibold rounded-[var(--sol-radius-control)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus size={15} aria-hidden="true" />
                        <span>أضف {Math.min(defaultAddQty, product.availableQty)} {product.unit}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
