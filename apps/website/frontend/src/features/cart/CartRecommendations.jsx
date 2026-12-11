import React from "react";
import { Link } from "react-router-dom";
import { Heart, Plus } from "lucide-react";
import { useWishlist } from "../../lib/context/WishlistContext.jsx";
import {
  FALLBACK_CART_IMAGE,
  computeDiscountPct,
  formatRupees,
  resolveProductImage,
} from "./cartUtils.js";

/**
 * Horizontal recommendation strip ("You may also like") rendered from live catalog API items.
 */
export default function CartRecommendations({ products, onAdd }) {
  const wishlistContext = useWishlist();

  if (!Array.isArray(products) || products.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="cart-recommendations"
      aria-label="You may also like"
      className="mt-9 sm:mt-10 w-full"
    >
      <h2 className="text-[20px] font-bold text-[#1A1A1A] mb-4">
        You may also like
      </h2>

      <div className="flex overflow-x-auto no-scrollbar gap-3.5 pb-1 snap-x snap-mandatory lg:grid lg:grid-cols-6 lg:gap-4 lg:overflow-visible lg:pb-0">
        {products.slice(0, 6).map((item) => {
          const id = item.id || item.productId || item.slug;
          const slug = item.slug || id;
          const productUrl = slug ? `/product/${slug}` : "/categories";
          const imgSrc = resolveProductImage(item);
          const price = Number(item.price || 0);
          const mrp = Number(item.mrp ?? item.oldPrice ?? price);
          const discountPct = computeDiscountPct(price, mrp);
          const hasDiscount = discountPct > 0 && mrp > price;
          const isWishlisted = wishlistContext?.isInWishlist
            ? wishlistContext.isInWishlist(id)
            : false;

          const handleToggleWishlist = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (wishlistContext?.toggleWishlist) {
              wishlistContext.toggleWishlist(item);
            }
          };

          return (
            <div
              key={id}
              data-testid="cart-rec-card"
              className="min-w-[162px] max-w-[180px] lg:min-w-0 lg:max-w-none snap-start flex flex-col justify-between rounded-[16px] border border-[#E7E8E5] bg-white p-2.5 hover:shadow-[0_4px_12px_rgba(16,24,40,0.06)] transition-shadow"
            >
              <div>
                <div className="relative w-full aspect-square rounded-[12px] bg-[#F7F7F7] overflow-hidden">
                  <Link to={productUrl} className="block w-full h-full">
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

                  {hasDiscount && (
                    <span className="absolute top-2 left-2 rounded-full bg-[#166534] text-white text-[9px] font-extrabold px-2 py-0.5 leading-tight pointer-events-none">
                      {discountPct}% OFF
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleWishlist}
                    aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    aria-pressed={isWishlisted}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white shadow-xs flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                  >
                    <Heart
                      size={14}
                      className={
                        isWishlisted
                          ? "fill-rose-500 text-rose-500"
                          : "text-[#101828]"
                      }
                    />
                  </button>
                </div>

                <Link
                  to={productUrl}
                  className="mt-2.5 text-[12px] sm:text-[13px] font-bold text-[#1A1A1A] hover:text-[#D49400] transition-colors line-clamp-2 leading-snug block"
                >
                  {item.name}
                </Link>
                <span className="mt-0.5 text-[11px] text-[#667085] block truncate">
                  {item.unit || "1 unit"}
                </span>
              </div>

              <div className="mt-3 pt-1 flex items-end justify-between gap-1.5">
                <div className="min-w-0">
                  <span className="text-[15px] font-extrabold text-[#1A1A1A] block leading-tight">
                    ₹{formatRupees(price)}
                  </span>
                  {hasDiscount && (
                    <span className="text-[11px] text-[#667085] line-through block leading-tight mt-0.5">
                      ₹{formatRupees(mrp)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onAdd(item)}
                  aria-label={`Add ${item.name} to cart`}
                  className="bg-[#F5B800] hover:bg-[#E5AC00] text-[#1A1A1A] text-[12px] font-extrabold px-3 py-1.5 rounded-full inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                >
                  <span>Add</span>
                  <Plus size={13} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
