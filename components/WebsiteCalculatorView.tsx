'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Download, RotateCcw, X } from 'lucide-react';

const BASE_BUILD_PRICE = 1500;
const MONTHLY_CARE_PRICE = 99;
const CATEGORY_PRICE = 500;

const BUILD_ITEMS = [
  { label: 'Pages', price: 500, defaultQuantity: '5' },
  { label: 'Contact forms', price: 250, defaultQuantity: '1' },
  { label: 'Categories', price: CATEGORY_PRICE, defaultQuantity: '0' },
];

const DEFAULT_QUANTITIES = Object.fromEntries(
  BUILD_ITEMS.map(({ label, defaultQuantity }) => [label, defaultQuantity]),
);

const ECOMMERCE_STORE = { label: 'E-commerce store', price: 2500 };
const ECOMMERCE_QUANTITY_ITEMS = [
  { label: 'Products', price: 250 },
  { label: 'Product categories', price: CATEGORY_PRICE },
];

const ADD_ONS = [
  { label: 'Media package', price: 1000 },
  { label: 'Search function', price: 500 },
  { label: 'Payment integration', price: 500 },
  { label: 'Directory listings', price: 2000 },
  { label: 'Members area', price: 2500 },
  { label: 'Social media feed', price: 500 },
  ECOMMERCE_STORE,
  { label: 'CRM integration', price: 500 },
  { label: 'ADA compliance', price: 2500 },
  { label: 'ADA tools', price: 250 },
];

const formatPrice = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  trailingZeroDisplay: 'stripIfInteger',
}).format;

type PricedItem = {
  label: string;
  price: number;
};

type EstimateItem = {
  id: string;
  label: string;
  priceInCents: number;
  quantity?: number;
};

function QuantityField({ label, price, value, onChange }: PricedItem & {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium text-[#1C1F23]">{label}</span>
        <span className="block text-xs text-[#586171]">{formatPrice(price)} each</span>
      </span>
      <input
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        value={value}
        onChange={({ currentTarget }) => {
          const { value, valueAsNumber } = currentTarget;
          if (value === '' || (Number.isSafeInteger(valueAsNumber) && valueAsNumber >= 0)) {
            onChange(value);
          }
        }}
        className="h-10 w-20 rounded-md border border-[#D6DBE3] bg-white px-3 text-right text-sm tabular-nums text-[#1C1F23] focus-visible:border-[#1061E3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1061E3]"
      />
    </label>
  );
}

export default function WebsiteCalculatorView() {
  const [quantities, setQuantities] = useState<Record<string, string>>(DEFAULT_QUANTITIES);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [customItems, setCustomItems] = useState<EstimateItem[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const customItemForm = useRef<HTMLFormElement>(null);

  const hasEcommerceStore = selectedAddOns.includes(ECOMMERCE_STORE.label);
  const quantityItems = hasEcommerceStore ? [...BUILD_ITEMS, ...ECOMMERCE_QUANTITY_ITEMS] : BUILD_ITEMS;
  const estimateItems: EstimateItem[] = [
    { id: 'base', label: 'Base website build', priceInCents: BASE_BUILD_PRICE * 100 },
    ...quantityItems.map(({ label, price }) => ({
      id: label,
      label,
      quantity: Number(quantities[label] ?? 0),
      priceInCents: price * 100,
    })).filter(({ quantity }) => quantity > 0),
    ...ADD_ONS.filter(({ label }) => selectedAddOns.includes(label)).map(({ label, price }) => ({
      id: label,
      label,
      priceInCents: price * 100,
    })),
    ...customItems,
  ];
  const estimateLines = estimateItems.map(item => ({
    ...item,
    amountInCents: item.priceInCents * (item.quantity ?? 1),
  }));
  const oneTimeTotal = estimateLines.reduce((total, { amountInCents }) => total + amountInCents, 0) / 100;

  async function handleDownload() {
    setIsDownloading(true);
    setDownloadError(false);
    try {
      const { downloadWebsiteEstimate } = await import('@/lib/websiteEstimatePdf');
      await downloadWebsiteEstimate({
        items: estimateLines.map(({ label, quantity, priceInCents, amountInCents }) => ({
          label,
          quantity: (quantity ?? 1).toLocaleString('en-US'),
          unitPrice: formatPrice(priceInCents / 100),
          amount: formatPrice(amountInCents / 100),
        })),
        oneTimeTotal: formatPrice(oneTimeTotal),
        monthlyCarePrice: formatPrice(MONTHLY_CARE_PRICE),
      });
    } catch {
      setDownloadError(true);
    } finally {
      setIsDownloading(false);
    }
  }

  function addCustomItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const label = String(fields.get('label') ?? '').trim();
    const price = String(fields.get('price') ?? '');
    const priceInCents = Math.round(Number(price) * 100);
    if (!label || !price || !Number.isSafeInteger(priceInCents) || priceInCents < 0) return;

    const item = { id: crypto.randomUUID(), label, priceInCents };
    setCustomItems(items => [...items, item]);
    form.reset();
  }

  const renderQuantityField = ({ label, price }: PricedItem) => (
    <QuantityField
      key={label}
      label={label}
      price={price}
      value={quantities[label] ?? '0'}
      onChange={value => setQuantities(current => ({ ...current, [label]: value }))}
    />
  );

  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#F6F8FB]">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1F23]">Website Calculator</h1>
          <button
            type="button"
            onClick={() => {
              setQuantities(DEFAULT_QUANTITIES);
              setSelectedAddOns([]);
              setCustomItems([]);
              setDownloadError(false);
              customItemForm.current?.reset();
            }}
            className="inline-flex items-center gap-2 rounded-md border border-[#D6DBE3] bg-white px-3 py-2 text-sm font-semibold text-[#344054] hover:bg-[#F0F2F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3]"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Reset estimate
          </button>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)]">
          <div className="grid gap-5">
            <section aria-labelledby="website-build-heading" className="rounded-lg border border-[#E2E4E9] bg-white px-5 py-4 shadow-sm">
              <h2 id="website-build-heading" className="text-base font-semibold text-[#1C1F23]">Website build</h2>
              <div className="mt-2 divide-y divide-[#E2E4E9]">
                <div className="flex justify-between gap-4 py-3 text-sm">
                  <span className="font-medium text-[#1C1F23]">Base website build</span>
                  <span className="font-semibold tabular-nums text-[#1C1F23]">{formatPrice(BASE_BUILD_PRICE)}</span>
                </div>
                {BUILD_ITEMS.map(renderQuantityField)}
              </div>
            </section>

            <section aria-labelledby="website-add-ons-heading" className="@container rounded-lg border border-[#E2E4E9] bg-white px-5 py-4 shadow-sm">
              <h2 id="website-add-ons-heading" className="text-base font-semibold text-[#1C1F23]">Add-ons</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {ADD_ONS.map(({ label, price }) => (
                  <label key={label} className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1 rounded-md border border-[#E2E4E9] px-2 py-3 text-sm hover:bg-[#F9FAFB] has-checked:border-[#9DC4FF] has-checked:bg-[#F0F6FF] @min-[32rem]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[32rem]:items-center @min-[32rem]:px-3">
                    <input
                      type="checkbox"
                      checked={selectedAddOns.includes(label)}
                      onChange={({ currentTarget: { checked } }) => setSelectedAddOns(current => (
                        checked ? [...current, label] : current.filter(item => item !== label)
                      ))}
                      className="mt-0.5 size-4 accent-[#1061E3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3] @min-[32rem]:mt-0"
                    />
                    <span className="break-words font-medium text-[#1C1F23]">{label}</span>
                    <span className="col-start-2 tabular-nums text-[#586171] @min-[32rem]:col-start-auto">{formatPrice(price)}</span>
                  </label>
                ))}
              </div>
              {hasEcommerceStore && (
                <div className="mt-3 divide-y divide-[#E2E4E9] border-t border-[#E2E4E9]">
                  {ECOMMERCE_QUANTITY_ITEMS.map(renderQuantityField)}
                </div>
              )}
            </section>

            <section aria-labelledby="website-custom-items-heading" className="@container rounded-lg border border-[#E2E4E9] bg-white px-5 py-4 shadow-sm">
              <h2 id="website-custom-items-heading" className="text-base font-semibold text-[#1C1F23]">Custom items</h2>
              <form ref={customItemForm} onSubmit={addCustomItem} className="mt-3 grid gap-3 @min-[27rem]:grid-cols-[minmax(0,1fr)_7rem_auto] @min-[27rem]:items-end">
                <label className="grid min-w-0 gap-1.5 text-sm font-medium text-[#1C1F23]">
                  Item name
                  <input name="label" type="text" required pattern={'.*\\S.*'} className="h-10 min-w-0 rounded-md border border-[#D6DBE3] bg-white px-3 focus-visible:outline-2 focus-visible:outline-[#1061E3]" />
                </label>
                <label className="grid min-w-0 gap-1.5 text-sm font-medium text-[#1C1F23]">
                  Price ($)
                  <input name="price" type="number" min="0" step="0.01" inputMode="decimal" required className="h-10 min-w-0 rounded-md border border-[#D6DBE3] bg-white px-3 tabular-nums focus-visible:outline-2 focus-visible:outline-[#1061E3]" />
                </label>
                <button type="submit" className="h-10 justify-self-start rounded-md bg-[#1061E3] px-4 text-sm font-semibold whitespace-nowrap text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3]">
                  Add item
                </button>
              </form>
              {customItems.length > 0 && (
                <ul className="mt-4 divide-y divide-[#E2E4E9] border-t border-[#E2E4E9]">
                  {customItems.map(({ id, label, priceInCents }) => (
                    <li key={id} className="flex items-center gap-3 py-2 text-sm text-[#344054]">
                      <span className="min-w-0 flex-1 break-words">{label}</span>
                      <span className="shrink-0 tabular-nums">{formatPrice(priceInCents / 100)}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        onClick={() => setCustomItems(items => items.filter(item => item.id !== id))}
                        className="shrink-0 rounded-md p-1.5 hover:bg-[#F0F2F5] focus-visible:outline-2 focus-visible:outline-[#1061E3]"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section aria-labelledby="website-estimate-heading" className="overflow-hidden rounded-lg border border-[#E2E4E9] bg-white shadow-sm lg:sticky lg:top-6">
            <div className="bg-[#003366] p-5 text-white">
              <h2 id="website-estimate-heading" className="text-base font-semibold">Website estimate</h2>
              <p id="website-one-time-label" className="mt-4 text-sm text-[#D6E8FF]">One-time build total</p>
              <output aria-labelledby="website-one-time-label" className="block break-words text-3xl font-bold tracking-tight tabular-nums">
                {formatPrice(oneTimeTotal)}
              </output>
            </div>
            <dl className="grid gap-3 p-5 text-sm">
              {estimateLines.map(({ id, label, quantity, amountInCents }) => (
                <div key={id} className="flex justify-between gap-3 text-[#344054]">
                  <dt className="min-w-0 break-words">{label}{quantity && ` × ${quantity}`}</dt>
                  <dd className="shrink-0 tabular-nums">{formatPrice(amountInCents / 100)}</dd>
                </div>
              ))}
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-[#E2E4E9] pt-4 text-[#1C1F23]">
                <dt className="font-semibold">Care plan</dt>
                <dd className="shrink-0 tabular-nums">
                  <span className="text-lg font-bold">{formatPrice(MONTHLY_CARE_PRICE)}</span> / month
                </dd>
              </div>
            </dl>
            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1061E3] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3] disabled:opacity-60"
              >
                <Download aria-hidden="true" className="size-4" />
                {isDownloading ? 'Preparing PDF…' : 'Download estimate'}
              </button>
              {downloadError && <p role="alert" className="mt-2 text-sm text-[#B42318]">The PDF download failed. Please try again.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
