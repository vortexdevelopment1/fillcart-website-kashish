import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp, Minus, Plus, Store } from "lucide-react";
import {
  FALLBACK_CART_IMAGE,
  computeDiscountPct,
  formatRupees,
  resolveProductImage,
} from "./cartUtils.js";

/**
 * Collapsible store-wise cart card displaying grouped items and quantity steppers.
 */
export default function CartStoreGroupCard({
  storeName,
  items,
  onIncrement,
  onDecrement,
  busyItemId,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section
      data-testid="cart-store-group"
      aria-label={`${storeName} items`}
      className="relative w-full bg-white overflow-hidden"
      style={{
        borderRadius: "15.23px",
        boxShadow: "0 0 2px 0 rgba(0, 0, 0, 0.25)",
      }}
    >
      {/* Store Header Row (EXACT 40px height, bg #FFECCE, padding 0 16px) */}
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        aria-expanded={!collapsed}
        className="w-full h-[40px] px-[16px] bg-[#FFECCE] hover:bg-[#FFE3B8] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer border-b border-[#F1E3C8]"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Store size={20} className="text-[#7B3B1B] shrink-0" />
          <span className="text-[15px] font-semibold text-[#1A1A1A] truncate leading-none">
            {storeName}
          </span>
          <span className="text-[12px] font-normal text-[#6B7280] shrink-0 leading-none">
            ({items.length} {items.length === 1 ? "item" : "items"})
          </span>
        </span>
        <span className="text-[#1A1A1A] shrink-0">
          {collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </span>
      </button>

      {/* Store Items List (EXACT 64px per row on desktop, 1px #F3EBDD divider) */}
      {!collapsed && (
        <div className="bg-white divide-y divide-[#F3EBDD]">
          {items.map((item) => {
            const qty = Math.max(1, Number(item.quantity || 1));
            const unitPrice = Number(item.price ?? item.product?.price ?? 0);
            const unitMrp = Math.max(
              unitPrice,
              Number(item.mrp || 0),
              Number(item.oldPrice || 0),
              Number(item.product?.mrp || 0),
              Number(item.product?.oldPrice || 0)
            );
            const linePrice = unitPrice * qty;
            const lineMrp = unitMrp * qty;
            const discountPct = computeDiscountPct(unitPrice, unitMrp);
            const hasDiscount = discountPct > 0 && lineMrp > linePrice;
            const targetSlug = item.slug || item.product?.slug || item.id;
            const productUrl = targetSlug ? `/product/${targetSlug}` : "/categories";
            const imgSrc = resolveProductImage(item);
            const unitLabel = item.unit || item.product?.unit || "1 unit";
            const isBusy = busyItemId === (item.itemId || item.id);

            return (
              <div
                key={item.itemId || item.id}
                data-testid="cart-item-row"
                className="px-[16px] py-2 sm:py-0 sm:h-[64px] flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3"
              >
                {/* Left: 64x44 Product Thumbnail + 15px Name / 12px Unit + 11px Discount Pill */}
                <div className="flex items-center gap-3 min-w-0 sm:flex-1">
                  <Link
                    to={productUrl}
                    className="w-[64px] h-[44px] rounded-[6px] border border-[#E5E7EB] bg-white overflow-hidden shrink-0 block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800]"
                  >
                    <img
                      src={imgSrc}
                      alt={item.name}
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_CART_IMAGE) {
                          e.currentTarget.src = FALLBACK_CART_IMAGE;
                        }
                      }}
                      className="w-full h-full object-cover object-center block"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 sm:flex-none sm:w-[190px]">
                    <Link
                      to={productUrl}
                      title={item.name}
                      className="text-[15px] font-semibold text-[#1A1A1A] hover:text-[#D49400] transition-colors truncate leading-[1.2] block"
                    >
                      {item.name}
                    </Link>

                    <span className="text-[12px] font-normal text-[#6B7280] leading-[1.2] mt-0.5 block truncate">
                      {unitLabel}
                    </span>
                  </div>

                  {/* Vertically centered Discount Pill Badge in middle column */}
                  {hasDiscount && (
                    <span className="hidden sm:inline-flex items-center rounded-full bg-[#E3F7E8] text-[#1B7F3B] text-[11px] font-semibold px-2.5 py-[2px] leading-tight whitespace-nowrap ml-2 shrink-0">
                      {discountPct}% OFF
                    </span>
                  )}
                </div>

                {/* Right: Mobile badge + 16px Price + 12px Strikethrough + 28px Stepper */}
                <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 pl-[76px] sm:pl-0 shrink-0">
                  <div className="flex items-center gap-2 sm:block sm:text-right">
                    {hasDiscount && (
                      <span className="sm:hidden inline-flex items-center rounded-full bg-[#E3F7E8] text-[#1B7F3B] text-[11px] font-semibold px-2 py-[2px] leading-tight whitespace-nowrap">
                        {discountPct}% OFF
                      </span>
                    )}
                    <div className="flex items-baseline gap-1.5 sm:justify-end">
                      <span className="text-[16px] font-bold text-[#1A1A1A] leading-none">
                        ₹{formatRupees(linePrice)}
                      </span>
                      {hasDiscount && (
                        <span className="text-[12px] font-normal text-[#9CA3AF] line-through leading-none">
                          ₹{formatRupees(lineMrp)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="inline-flex items-center justify-between w-[88px] h-[28px] rounded-full border border-[#F4C46A] bg-[#FFF3DD] px-1 select-none shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDecrement(item)}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7B3B1B] hover:bg-[#FFE6BA] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Minus size={13} strokeWidth={2.25} />
                    </button>
                    <span className="min-w-[20px] text-center text-[14px] font-semibold text-[#1A1A1A] leading-none">
                      {qty}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onIncrement(item)}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="w-6 h-6 rounded-full flex items-center justify-center text-[#7B3B1B] hover:bg-[#FFE6BA] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Plus size={13} strokeWidth={2.25} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Non-layout 0.85px #F1E3C8 border overlay so outer group height stays exact 104px (40 + 64) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius: "15.23px",
          border: "0.85px solid #F1E3C8",
        }}
      />
    </section>
  );
}
