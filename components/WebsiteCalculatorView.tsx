'use client';

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

const BASE_BUILD_PRICE = 1500;
const MONTHLY_CARE_PRICE = 99;

const BUILD_ITEMS = [
  { label: 'Pages', price: 500 },
  { label: 'Contact forms', price: 250 },
  { label: 'Categories', price: 500 },
];

const ECOMMERCE_STORE = { label: 'E-commerce store', price: 2500 };
const PRODUCTS = { label: 'Products', price: 250 };

const ADD_ONS = [
  { label: 'Media package', price: 1000 },
  { label: 'Search function', price: 500 },
  { label: 'Payment integration', price: 500 },
  { label: 'Directory listings', price: 2000 },
  { label: 'Members area', price: 2500 },
  { label: 'Social media feed', price: 500 },
  ECOMMERCE_STORE,
  { label: 'CRM integration', price: 500 },
];

const formatPrice = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
}).format;

function QuantityField({ label, price, value, onChange }: {
  label: string;
  price: number;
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
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);

  const hasEcommerceStore = selectedAddOns.includes(ECOMMERCE_STORE.label);
  const quantityItems = hasEcommerceStore ? [...BUILD_ITEMS, PRODUCTS] : BUILD_ITEMS;
  const quantityLines = quantityItems.map(({ label, price }) => {
    const quantity = Number(quantities[label] ?? 0);
    return { label, quantity, price: quantity * price };
  }).filter(({ quantity }) => quantity > 0);
  const addOnLines = ADD_ONS.filter(({ label }) => selectedAddOns.includes(label));
  const oneTimeTotal = [...quantityLines, ...addOnLines].reduce(
    (total, { price }) => total + price,
    BASE_BUILD_PRICE,
  );

  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#F6F8FB]">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1F23]">Website Calculator</h1>
          <button
            type="button"
            onClick={() => {
              setQuantities({});
              setSelectedAddOns([]);
            }}
            className="inline-flex items-center gap-2 rounded-md border border-[#D6DBE3] bg-white px-3 py-2 text-sm font-semibold text-[#344054] hover:bg-[#F0F2F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3]"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Reset estimate
          </button>
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)]">
          <div className="@container grid gap-5">
            <section aria-labelledby="website-build-heading" className="rounded-lg border border-[#E2E4E9] bg-white px-5 py-4 shadow-sm">
              <h2 id="website-build-heading" className="text-base font-semibold text-[#1C1F23]">Website build</h2>
              <div className="mt-2 divide-y divide-[#E2E4E9]">
                <div className="flex justify-between gap-4 py-3 text-sm">
                  <span className="font-medium text-[#1C1F23]">Base website build</span>
                  <span className="font-semibold tabular-nums text-[#1C1F23]">{formatPrice(BASE_BUILD_PRICE)}</span>
                </div>
                {BUILD_ITEMS.map(item => (
                  <QuantityField
                    key={item.label}
                    {...item}
                    value={quantities[item.label] ?? '0'}
                    onChange={value => setQuantities(current => ({ ...current, [item.label]: value }))}
                  />
                ))}
              </div>
            </section>

            <section aria-labelledby="website-add-ons-heading" className="rounded-lg border border-[#E2E4E9] bg-white px-5 py-4 shadow-sm @min-[32rem]:w-1/2">
              <h2 id="website-add-ons-heading" className="text-base font-semibold text-[#1C1F23]">Add-ons</h2>
              <div className="mt-3 grid gap-2">
                {ADD_ONS.map(({ label, price }) => (
                  <label key={label} className="flex cursor-pointer items-center gap-3 rounded-md border border-[#E2E4E9] px-3 py-3 text-sm hover:bg-[#F9FAFB] has-checked:border-[#9DC4FF] has-checked:bg-[#F0F6FF]">
                    <input
                      type="checkbox"
                      checked={selectedAddOns.includes(label)}
                      onChange={({ currentTarget: { checked } }) => setSelectedAddOns(current => (
                        checked ? [...current, label] : current.filter(item => item !== label)
                      ))}
                      className="size-4 shrink-0 accent-[#1061E3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1061E3]"
                    />
                    <span className="min-w-0 flex-1 font-medium text-[#1C1F23]">{label}</span>
                    <span className="shrink-0 tabular-nums text-[#586171]">{formatPrice(price)}</span>
                  </label>
                ))}
              </div>
              {hasEcommerceStore && (
                <div className="mt-3 border-t border-[#E2E4E9]">
                  <QuantityField
                    {...PRODUCTS}
                    value={quantities[PRODUCTS.label] ?? '0'}
                    onChange={value => setQuantities(current => ({ ...current, [PRODUCTS.label]: value }))}
                  />
                </div>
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
              <div className="flex justify-between gap-3 text-[#344054]">
                <dt>Base website build</dt>
                <dd className="shrink-0 tabular-nums">{formatPrice(BASE_BUILD_PRICE)}</dd>
              </div>
              {quantityLines.map(({ label, price, quantity }) => (
                <div key={label} className="flex justify-between gap-3 text-[#344054]">
                  <dt>{label} × {quantity}</dt>
                  <dd className="shrink-0 tabular-nums">{formatPrice(price)}</dd>
                </div>
              ))}
              {addOnLines.map(({ label, price }) => (
                <div key={label} className="flex justify-between gap-3 text-[#344054]">
                  <dt>{label}</dt>
                  <dd className="shrink-0 tabular-nums">{formatPrice(price)}</dd>
                </div>
              ))}
              <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-[#E2E4E9] pt-4 text-[#1C1F23]">
                <dt className="font-semibold">Care plan</dt>
                <dd className="shrink-0 tabular-nums">
                  <span className="text-lg font-bold">{formatPrice(MONTHLY_CARE_PRICE)}</span> / month
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
