import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Minus, Heart } from "lucide-react";
import { useCart } from "../../lib/context/CartContext.jsx";
import { useWishlist } from "../../lib/context/WishlistContext.jsx";

/**
 * Reusable ProductCard Component (Exact Figma Specification)
 *
 * - Dimensions: 191.825 x 310.1px on desktop, Radius: 18px, Border: 0.8px solid #E7E8E5, Bg: #FFFFFF
 * - Image: Direct inside card, 7px inset top/left/right, ~176 x 173.5px, radius 14px, object-cover
 * - Text block: 190.225 x 128px, padding 13px 12px (content width 166.225px)
 *   - Title row: 36px (min-h 32px, pt 4px)
 *   - Unit row: 17px (pt 3px)
 *   - Price row: 49px (min-h 39px, pt 10px, space-between)
 */
export default function ProductCard({ product, className = "", wishlistAriaPressed = true }) {
  const navigate = useNavigate();
  const { cart, addToCart, removeFromCart } = useCart();
  const wishlistContext = useWishlist();
  const [localWishlisted, setLocalWishlisted] = useState(false);

  // Image source
  const fallbackAsset =
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png";
  const defaultImage = product?.image || product?.img || fallbackAsset;
  const [imgSrc, setImgSrc] = useState(defaultImage);

  // Sync state if product prop changes
  React.useEffect(() => {
    setImgSrc(product?.image || product?.img || fallbackAsset);
  }, [product?.image, product?.img]);

  if (!product) return null;

  const id = product.id || product.productId || product._id || product.slug;
  const targetSlug = product.slug || id;
  const name = product.name || "Product";
  const unit = product.unit || "1 unit";
  const price = Number(product.price || 0);
  const oldPrice = Number(product.oldPrice || product.mrp || 0);

  // Compute discount percentage dynamically
  const discountPercent = oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  const discountLabel = product.badge || (discountPercent > 0 ? `${discountPercent}% OFF` : "");
  const hasDiscount = Boolean(discountLabel);

  // Cart quantity check
  const cartItem = (cart || []).find(
    (item) => item && (item.id === id || item.productId === id || item._id === id)
  );
  const quantity = cartItem?.quantity || 0;

  // Wishlist check
  const isWishlisted = wishlistContext?.isInWishlist
    ? wishlistContext.isInWishlist(id)
    : localWishlisted;

  const handleToggleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlistContext?.toggleWishlist) {
      wishlistContext.toggleWishlist(product);
    } else {
      setLocalWishlisted((prev) => !prev);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product);
  };

  const handleRemove = (e) => {
    e.preventDefault();
    e.stopPropagation();
    removeFromCart(id);
  };

  // Whole card click handler: ignores clicks originating from buttons or links
  const handleCardClick = (e) => {
    if (e.target.closest("button") || e.target.closest("a")) return;
    navigate(`/product/${targetSlug}`);
  };

  return (
    <div
      data-testid="product-card"
      onClick={handleCardClick}
      style={{
        backgroundColor: "var(--product-card-bg, #FFFFFF)",
        borderColor: "var(--product-card-border, #E7E8E5)",
        fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
      }}
      className={`group w-full h-full lg:h-[310.1px] rounded-[18px] border-[0.8px] shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col overflow-hidden text-left relative transition-all duration-200 hover:-translate-y-[2px] hover:shadow-[0_4px_16px_rgba(16,24,40,0.08)] motion-reduce:transition-none motion-reduce:hover:transform-none select-none cursor-pointer ${className}`}
    >
      {/* 1. Image Box: Direct inside card, 7px inset top/left/right, radius 14px */}
      <div
        data-testid="card-image-box"
        className="relative mx-[7px] mt-[7px] aspect-square lg:aspect-auto lg:h-[173.5px] rounded-[14px] overflow-hidden shrink-0"
      >
        <Link
          to={`/product/${targetSlug}`}
          aria-label={`View ${name}`}
          className="block w-full h-full rounded-[14px] overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-2"
        >
          <img
            src={imgSrc}
            alt={name}
            width={176}
            height={174}
            loading="lazy"
            decoding="async"
            onError={() => setImgSrc(fallbackAsset)}
            className="block w-full h-full object-cover object-center rounded-[14px] select-none transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
        </Link>

        {/* Discount Badge (Top Left of image) */}
        {hasDiscount && Boolean(discountLabel) && (
          <div
            data-testid="card-discount-badge"
            style={{
              backgroundColor: "var(--product-badge-discount-bg, #166534)",
              fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
              zIndex: 2,
            }}
            className="absolute top-[8px] left-[8px] rounded-full px-[8px] py-[3px] select-none pointer-events-none"
          >
            <span className="text-[9px] lg:text-[8px] font-extrabold leading-[12px] tracking-normal uppercase text-white block">
              {discountLabel}
            </span>
          </div>
        )}

        {/* Wishlist Heart Button (Top Right of image: small white rounded-square) */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlistAriaPressed ? isWishlisted : undefined}
          data-testid="card-wishlist-btn"
          style={{ position: "absolute", zIndex: 2 }}
          className="absolute top-[8px] right-[8px] w-[26px] h-[26px] rounded-[8px] bg-white shadow-xs flex items-center justify-center transition-all hover:bg-white active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-1 touch-manipulation after:absolute after:-inset-1.5 after:content-['']"
        >
          <Heart
            size={14}
            className={`transition-colors ${
              isWishlisted
                ? "fill-rose-500 text-rose-500"
                : "text-[#101828] hover:text-rose-500"
            }`}
          />
        </button>
      </div>

      {/* 2. Text Block (190.225 x 128px, padding 13px 12px) */}
      <div
        data-testid="card-text-block"
        className="w-full h-[128px] px-[12px] py-[13px] flex flex-col min-w-0 shrink-0"
      >
        {/* Title Row: 166.225 x 36px, min-h 32px, pt 4px */}
        <h3
          data-testid="card-title-row"
          title={name}
          style={{
            color: "var(--product-title-color, #101828)",
            fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
          }}
          className="w-full h-[36px] min-h-[32px] pt-[4px] text-[12px] lg:text-[11px] font-extrabold leading-[15.4px] tracking-normal overflow-hidden"
        >
          <Link
            to={`/product/${targetSlug}`}
            className="line-clamp-2 hover:text-[#D49400] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-2 rounded-xs"
          >
            {name}
          </Link>
        </h3>

        {/* Unit Row: 166.225 x 17px, pt 3px */}
        <span
          data-testid="card-unit-row"
          style={{
            color: "var(--product-unit-color, #667085)",
            fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
          }}
          className="w-full h-[17px] pt-[3px] text-[10px] lg:text-[9px] font-normal leading-[13.5px] tracking-normal truncate block"
        >
          {unit}
        </span>

        {/* Price Row: 166.225 x 49px, min-h 39px, pt 10px, justify-between */}
        <div
          data-testid="card-price-row"
          className="w-full h-[49px] min-h-[39px] pt-[10px] flex items-end justify-between gap-1"
        >
          {/* Left: Price Stack */}
          <div className="flex flex-col justify-end leading-none">
            <span
              style={{
                color: "var(--product-price-color, #101828)",
                fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
              }}
              className="text-[15px] font-bold leading-[22.5px] tracking-normal block"
            >
              ₹{price}
            </span>
            {hasDiscount && (
              <span
                style={{
                  color: "var(--product-old-price-color, #667085)",
                  fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
                }}
                className="text-[8px] font-normal leading-[12px] tracking-normal line-through -mt-0.5 block"
              >
                ₹{oldPrice}
              </span>
            )}
          </div>

          {/* Right: Add Button or Stepper (68 x 34px yellow pill) */}
          {quantity === 0 ? (
            <button
              type="button"
              onClick={handleAdd}
              aria-label={`Add ${name} to cart`}
              data-testid="card-add-btn"
              style={{
                backgroundColor: "var(--product-add-btn-bg, #F5B800)",
                color: "var(--product-add-btn-text, #101828)",
                fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
              }}
              className="w-[68px] h-[34px] rounded-full text-[12px] font-extrabold flex items-center justify-center gap-1 shadow-xs hover:bg-[#E5AC00] active:scale-95 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-1 select-none touch-manipulation"
            >
              <span>Add</span>
              <Plus size={14} strokeWidth={2.5} className="shrink-0" />
            </button>
          ) : (
            <div
              data-testid="card-qty-stepper"
              style={{
                backgroundColor: "var(--product-add-btn-bg, #F5B800)",
                fontFamily: "var(--font-sans, 'Manrope', sans-serif)",
              }}
              className="w-[68px] h-[34px] rounded-full flex items-center justify-between px-1.5 shadow-xs select-none"
            >
              <button
                type="button"
                onClick={handleRemove}
                aria-label={`Decrease ${name} quantity`}
                className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/10 active:scale-90 transition-all text-[#101828] cursor-pointer focus:outline-none touch-manipulation relative after:absolute after:-inset-2 after:content-['']"
              >
                <Minus size={12} strokeWidth={2.5} />
              </button>
              <span className="text-[11px] font-extrabold text-[#101828]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={handleAdd}
                aria-label={`Increase ${name} quantity`}
                className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/10 active:scale-90 transition-all text-[#101828] cursor-pointer focus:outline-none touch-manipulation relative after:absolute after:-inset-2 after:content-['']"
              >
                <Plus size={12} strokeWidth={2.5} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
