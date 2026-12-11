import React, { useState, useEffect } from "react";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck,
  Tag,
  X,
} from "lucide-react";
import { formatRupees } from "./cartUtils.js";

/**
 * Sticky Order Summary sidebar card with breakdown, collapsible promo code, and checkout CTA.
 */
export default function CartOrderSummary({
  cartCount,
  cartTotal,
  discount,
  deliveryFee,
  taxesAndHandling,
  grandTotal,
  appliedPromo,
  promoCode,
  setPromoCode,
  promoError,
  setPromoError,
  promoLoading,
  onApplyPromo,
  onRemovePromo,
  onProceedToCheckout,
  disabled,
}) {
  const [promoOpen, setPromoOpen] = useState(Boolean(appliedPromo || promoError));
  const [showDeliveryInfo, setShowDeliveryInfo] = useState(false);

  useEffect(() => {
    if (appliedPromo || promoError) {
      setPromoOpen(true);
    }
  }, [appliedPromo, promoError]);

  return (
    <aside
      data-testid="cart-order-summary"
      className="w-full lg:w-[384px] lg:sticky lg:top-24 rounded-[24px] bg-[#FFF8EE] border border-[#FFE7CA] p-[24px]"
    >
      <h2 className="text-[22px] font-bold text-[#1A1A1A] leading-tight pb-[12px] border-b border-[#F3E2C5]">
        Order Summary
      </h2>

      {/* Line-item breakdown */}
      <div className="mt-[14px] space-y-[12px] text-[16px] leading-snug text-[#1A1A1A]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#1A1A1A]">
            Item Total ({cartCount} {cartCount === 1 ? "Item" : "Items"})
          </span>
          <span className="font-bold text-[#1A1A1A]">
            ₹{formatRupees(cartTotal)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#1A1A1A]">Discount</span>
          <span
            className={`font-bold ${
              discount > 0 ? "text-[#16A34A]" : "text-[#1A1A1A]"
            }`}
          >
            {discount > 0 ? `- ₹${formatRupees(discount)}` : "₹0"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#1A1A1A] relative">
            <span>Delivery Fee</span>
            <button
              type="button"
              onClick={() => setShowDeliveryInfo((prev) => !prev)}
              aria-label="Delivery fee information"
              title="Free delivery on orders ₹299 and above; otherwise ₹39."
              className="text-[#4B5563] hover:text-[#1A1A1A] transition-colors cursor-pointer"
            >
              <Info size={14} />
            </button>
          </span>
          <span className="font-bold text-[#1A1A1A]">
            ₹{formatRupees(deliveryFee)}
          </span>
        </div>

        {showDeliveryInfo && (
          <p className="text-[11px] font-medium text-[#667085] bg-[#FDE8C8] rounded-lg px-2.5 py-1.5">
            Free delivery on orders of ₹299 or more (standard fee ₹39 below ₹299).
          </p>
        )}

        {Number(taxesAndHandling) > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-[#1A1A1A]">Taxes &amp; Charges</span>
            <span className="font-bold text-[#1A1A1A]">
              ₹{formatRupees(taxesAndHandling)}
            </span>
          </div>
        )}
      </div>

      {/* Highlighted Total Payable Box (~46px height, radius 12px, bg #FDE8C8) */}
      <div className="mt-[16px] h-[46px] rounded-[12px] bg-[#FDE8C8] px-4 flex items-center justify-between gap-2">
        <span className="text-[18px] font-bold text-[#1A1A1A] leading-none">
          Total Payable
        </span>
        <span className="text-[24px] font-extrabold text-[#1A1A1A] leading-none tracking-tight">
          ₹{formatRupees(grandTotal)}
        </span>
      </div>

      {/* Primary Checkout CTA (44-46px height, 16px/600) */}
      <button
        type="button"
        onClick={onProceedToCheckout}
        disabled={disabled}
        className="mt-[16px] w-full h-[46px] bg-[#F5B800] hover:bg-[#E5AC00] disabled:opacity-45 text-[#1A1A1A] text-[16px] font-semibold px-6 rounded-full inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <span>Proceed to Checkout</span>
        <ArrowRight size={17} strokeWidth={2.25} />
      </button>

      {/* Secure & Safe Payments trust row */}
      <div className="mt-[14px] flex items-center gap-3">
        <span className="flex-1 h-px bg-[#ECE0C2]" />
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B7280] whitespace-nowrap">
          <ShieldCheck size={14} className="text-[#6B7280] shrink-0" />
          <span>Secure &amp; Safe Payments</span>
        </span>
        <span className="flex-1 h-px bg-[#ECE0C2]" />
      </div>

      {/* Compact Collapsible Promo Code Row */}
      <div className="mt-[10px]">
        <button
          type="button"
          onClick={() => setPromoOpen((prev) => !prev)}
          aria-expanded={promoOpen}
          className="w-full flex items-center justify-between text-[13px] font-semibold text-[#6E3614] hover:text-[#4D240B] py-0.5 cursor-pointer transition-colors"
        >
          <span className="inline-flex items-center gap-1.5">
            <Tag size={13} />
            <span>Have a promo code?</span>
          </span>
          {promoOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {promoOpen && (
          <div className="mt-2 rounded-[12px] bg-white border border-[#EFE1BE] p-3">
            {appliedPromo ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-[#1A1A1A] flex items-center gap-1.5">
                    <span className="bg-[#E3F5E9] text-[#15803D] px-2 py-0.5 rounded-full font-extrabold">
                      {appliedPromo.code}
                    </span>
                    <span>Applied</span>
                  </div>
                  {appliedPromo.description && (
                    <p className="text-[11px] text-[#667085] mt-0.5 truncate">
                      {appliedPromo.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRemovePromo}
                  className="text-[12px] font-bold text-[#B42318] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <X size={13} /> Remove
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={onApplyPromo} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter promo code (e.g. WELCOME10)"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    className="min-w-0 flex-1 bg-[#F9FAFB] border border-[#E7E8E5] rounded-full px-3.5 py-2 text-[12px] font-semibold uppercase text-[#1A1A1A] outline-none focus:border-[#F5B800]"
                  />
                  <button
                    type="submit"
                    disabled={promoLoading}
                    className="bg-[#F5B800] hover:bg-[#E5AC00] disabled:opacity-50 text-[#1A1A1A] text-[12px] font-extrabold rounded-full px-4 py-2 transition-colors cursor-pointer shrink-0"
                  >
                    {promoLoading ? "..." : "Apply"}
                  </button>
                </form>

                {promoError && (
                  <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-[#B42318]">
                    <AlertCircle size={12} className="shrink-0" />
                    <span>{promoError}</span>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#667085]">
                  <span>Try:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPromoCode("WELCOME10");
                      setPromoError("");
                    }}
                    className="px-2 py-0.5 rounded-full bg-[#FFF7E8] border border-[#F3E3B8] font-bold text-[#1A1A1A] hover:bg-[#FDE8C8] cursor-pointer"
                  >
                    WELCOME10
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPromoCode("FREEDEL");
                      setPromoError("");
                    }}
                    className="px-2 py-0.5 rounded-full bg-[#FFF7E8] border border-[#F3E3B8] font-bold text-[#1A1A1A] hover:bg-[#FDE8C8] cursor-pointer"
                  >
                    FREEDEL
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
