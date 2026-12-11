import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ChevronRight,
  Home,
  Lock,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "../../lib/context/CartContext.jsx";
import catalogService from "../../services/catalogService.js";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import Logo from "../../components/common/Logo.jsx";
import CartStoreGroupCard from "./CartStoreGroupCard.jsx";
import CartOrderSummary from "./CartOrderSummary.jsx";
import CartRecommendations from "./CartRecommendations.jsx";
import { groupCartByStore } from "./cartUtils.js";

export default function CartPage() {
  const {
    cart,
    addToCart,
    removeFromCart,
    clearCart,
    cartCount,
    cartTotal,
    deliveryFee,
    tax: taxesAndHandling,
    discount,
    grandTotal,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    cartLoading,
    user,
  } = useCart();

  const navigate = useNavigate();

  // Promo code states
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [showCheckoutLoginModal, setShowCheckoutLoginModal] = useState(false);

  // Action & error states for stepper / add-to-cart
  const [busyItemId, setBusyItemId] = useState(null);
  const [cartActionError, setCartActionError] = useState("");

  // Backend catalog recommendations ("You may also like") & missing item metadata cache
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [hydratedMeta, setHydratedMeta] = useState({});

  useEffect(() => {
    let active = true;
    const loadRecommendations = async () => {
      try {
        const res = await catalogService.getProducts({ sort: "popular", limit: 12 });
        if (active && Array.isArray(res?.items)) {
          setCatalogProducts(res.items);
        }
      } catch (err) {
        console.warn("Failed to load cart recommendations:", err);
      }
    };
    loadRecommendations();
    return () => {
      active = false;
    };
  }, []);

  // Hydrate missing store / MRP metadata for guest items added from pages that omit store/mrp
  const missingMetaSlugsKey = useMemo(
    () =>
      cart
        .filter((it) => it?.slug && (!it.store || !(Number(it.mrp) > Number(it.price))))
        .map((it) => it.slug)
        .filter((slug) => !hydratedMeta[slug])
        .sort()
        .join(","),
    [cart, hydratedMeta]
  );

  useEffect(() => {
    if (!missingMetaSlugsKey) return;
    let active = true;
    const slugs = missingMetaSlugsKey.split(",").filter(Boolean);

    Promise.all(
      slugs.map((slug) =>
        catalogService
          .getProduct(slug)
          .then((prod) => ({ slug, prod }))
          .catch(() => null)
      )
    ).then((results) => {
      if (!active) return;
      const patch = {};
      for (const entry of results) {
        if (entry?.prod) {
          patch[entry.slug] = {
            store: entry.prod.store || "",
            mrp: entry.prod.mrp || entry.prod.oldPrice || entry.prod.price,
            unit: entry.prod.unit || "",
            image: entry.prod.image || "",
          };
        }
      }
      if (Object.keys(patch).length > 0) {
        setHydratedMeta((prev) => ({ ...prev, ...patch }));
      }
    });

    return () => {
      active = false;
    };
  }, [missingMetaSlugsKey]);

  const enrichedCart = useMemo(
    () =>
      cart.map((item) => {
        const meta = item?.slug ? hydratedMeta[item.slug] : null;
        if (!meta) return item;
        return {
          ...item,
          store: item.store || meta.store,
          mrp: Math.max(Number(item.mrp || 0), Number(item.oldPrice || 0), Number(meta.mrp || 0), Number(item.price || 0)),
          unit: item.unit || meta.unit,
        };
      }),
    [cart, hydratedMeta]
  );

  const recommendations = useMemo(() => {
    if (!Array.isArray(catalogProducts) || catalogProducts.length === 0) {
      return [];
    }
    const cartIds = new Set(
      cart
        .flatMap((it) => [it?.id, it?.productId, it?.slug])
        .filter(Boolean)
        .map((v) => String(v))
    );
    const fresh = catalogProducts.filter(
      (p) => !cartIds.has(String(p.id)) && !cartIds.has(String(p.slug))
    );
    const fallbackPool = catalogProducts.filter(
      (p) => cartIds.has(String(p.id)) || cartIds.has(String(p.slug))
    );
    return [...fresh, ...fallbackPool].slice(0, 6);
  }, [catalogProducts, cart]);

  const storeGroups = useMemo(() => groupCartByStore(enrichedCart), [enrichedCart]);

  const appliedPromo =
    user && appliedCoupon
      ? {
          code: appliedCoupon.code,
          description:
            appliedCoupon.description || `Coupon ${appliedCoupon.code} applied`,
          value: appliedCoupon.discountValue,
        }
      : null;

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    setPromoError("");
    const cleanCode = promoCode.trim().toUpperCase();

    if (!cleanCode) {
      setPromoError("Please enter a promo code.");
      return;
    }

    if (!user || typeof applyCoupon !== "function") {
      setPromoError("Please log in to apply a promo code.");
      return;
    }

    setPromoLoading(true);
    try {
      await applyCoupon(cleanCode);
      setPromoCode("");
      sessionStorage.setItem("fillcart_applied_coupon", cleanCode);
    } catch (err) {
      setPromoError(err?.message || "Invalid or ineligible coupon code.");
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = async () => {
    setPromoError("");
    if (user && typeof removeCoupon === "function") {
      try {
        await removeCoupon();
      } catch (err) {
        setPromoError(err?.message || "Could not remove coupon.");
      }
    }
    sessionStorage.removeItem("fillcart_applied_coupon");
  };

  const handleIncrementItem = async (item) => {
    setCartActionError("");
    const busyKey = item.itemId || item.id;
    setBusyItemId(busyKey);
    try {
      await addToCart(item, 1);
    } catch (err) {
      setCartActionError(
        err?.message || `Could not increase quantity for ${item.name}.`
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDecrementItem = async (item) => {
    setCartActionError("");
    const busyKey = item.itemId || item.id;
    setBusyItemId(busyKey);
    try {
      await removeFromCart(item.itemId || item.id);
    } catch (err) {
      setCartActionError(
        err?.message || `Could not update quantity for ${item.name}.`
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleAddRecommendation = async (product) => {
    setCartActionError("");
    try {
      await addToCart(product, 1);
    } catch (err) {
      setCartActionError(
        err?.message || `Could not add ${product.name} to cart.`
      );
    }
  };

  const handleClearCart = async () => {
    setCartActionError("");
    await clearCart();
  };

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;
    if (!user) {
      setShowCheckoutLoginModal(true);
      return;
    }
    navigate("/checkout");
  };

  return (
    <div
      className="bg-white min-h-screen text-[#101828] flex flex-col"
      style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
    >
      <Navbar />

      <main
        data-testid="cart-container"
        className="flex-1 w-full max-w-[1216px] mx-auto px-4 sm:px-6 xl:px-0 pt-[16px] pb-10"
      >
        {/* Single Clean Breadcrumb directly above Heading Row */}
        <nav
          aria-label="Breadcrumb"
          className="mb-[14px] flex items-center gap-2 text-[14px] leading-tight"
        >
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-normal text-[#6B7280] hover:text-[#1A1A1A] transition-colors"
          >
            <Home size={14} />
            <span>Home</span>
          </Link>
          <ChevronRight size={14} className="text-[#98A2B3]" />
          <span className="font-bold text-[#1A1A1A]">Your Cart</span>
        </nav>
        {cartLoading && cart.length === 0 ? (
          <div className="py-16 text-center text-sm font-semibold text-[#667085]">
            Loading your cart...
          </div>
        ) : cart.length === 0 ? (
          /* Empty Cart State */
          <div>
            <div className="bg-[#FFF8EE] border border-[#FFE7CA] rounded-[24px] p-8 sm:p-12 text-center max-w-xl mx-auto my-6 shadow-2xs">
              <div className="flex justify-center mb-5">
                <Logo size="default" />
              </div>
              <h1 className="text-[24px] font-bold text-[#1A1A1A] mb-2">
                Your cart is empty
              </h1>
              <p className="text-[#667085] mb-7 max-w-sm mx-auto text-sm font-medium">
                Looks like you haven&apos;t added anything to your cart yet. Browse our categories and grab some fresh items!
              </p>
              <Link
                to="/categories"
                className="inline-flex items-center gap-2 bg-[#F5B800] hover:bg-[#E5AC00] text-[#1A1A1A] font-bold px-8 py-3 rounded-full shadow-xs transition-colors"
              >
                Start Shopping
              </Link>
            </div>

            <CartRecommendations
              products={recommendations}
              onAdd={handleAddRecommendation}
            />
          </div>
        ) : (
          /* Active Cart 2-Column Layout (799px + 33px gap + 384px = 1216px at 1440px) */
          <div>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_384px] xl:grid-cols-[799px_384px] lg:gap-8 xl:gap-[33px] items-start">
              {/* Left Column (799px on desktop) */}
              <div data-testid="cart-left-col" className="min-w-0">
                {/* Left Heading Row (~48px height, 16px gap below before list) */}
                <div className="h-[48px] flex items-center justify-between gap-4 mb-[16px]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-[32px] h-[32px] rounded-[8px] bg-[#7B3B1B] text-white flex items-center justify-center shrink-0">
                      <ShoppingCart size={16} />
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                      <h1 className="text-[22px] sm:text-[24px] font-bold text-[#1A1A1A] leading-tight">
                        Your Cart
                      </h1>
                      <span className="text-[16px] sm:text-[18px] font-normal text-[#6B7280] leading-tight">
                        ({cartCount} {cartCount === 1 ? "Item" : "Items"})
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearCart}
                    className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#4B5563] hover:text-[#B42318] transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 size={15} />
                    <span>Clear Cart</span>
                  </button>
                </div>

                {/* Inline Stock / Action Error Banner */}
                {cartActionError && (
                  <div
                    role="alert"
                    className="mb-[16px] rounded-[12px] bg-[#FEF3F2] border border-[#FECDCA] px-4 py-3 flex items-center justify-between gap-3 text-[13px] font-semibold text-[#B42318]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <AlertCircle size={16} className="shrink-0" />
                      <span>{cartActionError}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCartActionError("")}
                      aria-label="Dismiss cart error"
                      className="text-[#B42318] hover:opacity-75 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}

                {/* Store-wise Grouped Cards (16px gap -> 3x104 + 2x16 = 344px) */}
                <div data-testid="cart-groups-list" className="flex flex-col gap-[16px]">
                  {storeGroups.map((group) => (
                    <CartStoreGroupCard
                      key={group.key}
                      storeName={group.storeName}
                      items={group.items}
                      onIncrement={handleIncrementItem}
                      onDecrement={handleDecrementItem}
                      busyItemId={busyItemId}
                    />
                  ))}
                </div>
              </div>

              {/* Right Column: Sticky Order Summary (384px on desktop) */}
              <CartOrderSummary
                cartCount={cartCount}
                cartTotal={cartTotal}
                discount={discount}
                deliveryFee={deliveryFee}
                taxesAndHandling={taxesAndHandling}
                grandTotal={grandTotal}
                appliedPromo={appliedPromo}
                promoCode={promoCode}
                setPromoCode={setPromoCode}
                promoError={promoError}
                setPromoError={setPromoError}
                promoLoading={promoLoading}
                onApplyPromo={handleApplyPromo}
                onRemovePromo={handleRemovePromo}
                onProceedToCheckout={handleProceedToCheckout}
                disabled={cart.length === 0}
              />
            </div>

            {/* Bottom Section: You may also like */}
            <CartRecommendations
              products={recommendations}
              onAdd={handleAddRecommendation}
            />
          </div>
        )}
      </main>

      {/* Guest "Login to Proceed" Modal */}
      {showCheckoutLoginModal && (
        <div
          className="fixed inset-0 bg-[#111925]/55 backdrop-blur-sm z-[99999] flex items-center justify-center p-4"
          style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
        >
          <div className="bg-white rounded-[24px] w-full max-w-[380px] p-6 shadow-[0_20px_60px_rgba(15,23,42,0.14)] border border-[#ECEEF2] text-center relative">
            <button
              type="button"
              onClick={() => setShowCheckoutLoginModal(false)}
              aria-label="Close login prompt"
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F4F5F8] hover:bg-[#ECEEF2] text-[#101828] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>

            <div className="w-12 h-12 rounded-full bg-[#FFF8E1] border border-[#FEC201]/40 text-[#D49400] flex items-center justify-center mx-auto mb-3.5">
              <Lock size={20} />
            </div>

            <h2 className="text-lg font-extrabold text-[#101828] tracking-tight">
              Login to Proceed
            </h2>
            <p className="text-xs text-[#667085] font-medium mt-1.5 mb-6 leading-relaxed">
              Please log in to continue to checkout and place your order.
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowCheckoutLoginModal(false)}
                className="flex-1 h-11 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F4F5F8] text-[#101828] text-[13px] font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCheckoutLoginModal(false);
                  navigate("/login?redirect=/checkout&returnTo=/checkout");
                }}
                className="flex-1 h-11 rounded-full bg-[#F5B800] hover:bg-[#E0A800] text-[#101828] text-[13px] font-extrabold shadow-xs transition-all cursor-pointer"
              >
                Login Now
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
