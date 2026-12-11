import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import apiClient from "../../services/apiClient.js";
import customerService, { mapCartItemFromBackend } from "../../services/customerService.js";
import { useAuth } from "./AuthContext.jsx";
import { Lock, X } from "lucide-react";

const CartContext = createContext(null);

const GUEST_CART_KEY = "fillcarts_guest_cart";
const USER_LOCATION_KEY = "fillcarts_user_location";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_GUEST_LOCATION = {
  city: "Indore",
  area: "Vijay Nagar",
  pincode: "452010",
  state: "M.P.",
  formatted: "Vijay Nagar, Indore (452010)",
  lat: 22.7533,
  lng: 75.8937,
  isGps: false,
};

export function buildLocationFromAddress(addr, { isManualSelection = false } = {}) {
  if (!addr) return DEFAULT_GUEST_LOCATION;
  const area = addr.addressLine1 || addr.line1 || addr.street || addr.locality || addr.city || "";
  const city = addr.city || "Delivery Location";
  const pincode = addr.pincode || addr.postal_code || "";
  return {
    city,
    area,
    pincode,
    state: addr.state || "M.P.",
    lat: addr.lat || addr.latitude,
    lng: addr.lng || addr.longitude,
    formatted: addr.address_line || `${area}${area && city ? ", " : ""}${city}`,
    isGps: false,
    addressId: addr.id,
    isDefaultAddress: Boolean(addr.isDefault),
    isManualSelection,
    isUserSelected: true,
  };
}

function toSafeSlug(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractStoreInfo(product) {
  const storeObj =
    product?.store && typeof product.store === "object" ? product.store : null;
  const storeName =
    typeof product?.store === "string"
      ? product.store.trim()
      : storeObj?.name || product?.storeName || "";
  const storeId = product?.storeId || storeObj?.id || null;
  const storeSlug = product?.storeSlug || storeObj?.slug || "";
  const storeKey = (storeSlug || storeId || storeName || "").toString().toLowerCase().trim();
  return { storeName, storeId, storeSlug, storeKey };
}

export function CartProvider({ children }) {
  const { user: authUser, setUser: setAuthUser, logout: authLogout, loading: authLoading } = useAuth();
  const user = authUser;
  const setUser = setAuthUser;
  const loadingUser = authLoading;

  const [cart, setCart] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem(GUEST_CART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [serverCartRaw, setServerCartRaw] = useState(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Derived financials from backend or fallback calculations
  const [serverTotals, setServerTotals] = useState({
    subtotal: 0,
    totalItems: 0,
    deliveryFee: 0,
    tax: 0,
    discount: 0,
    total: 0,
    appliedCoupon: null,
    appliedCouponCode: null,
  });

  // Global Location State (Non-secret UI preference, preserved in localStorage)
  const [userLocation, setUserLocation] = useState(() => {
    const saved = localStorage.getItem(USER_LOCATION_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return DEFAULT_GUEST_LOCATION;
  });

  const changeLocation = useCallback((newLoc) => {
    setUserLocation(newLoc);
    localStorage.setItem(USER_LOCATION_KEY, JSON.stringify(newLoc));
  }, []);

  const resetUserAddressLocation = useCallback(() => {
    setUserLocation((prev) => {
      if (prev?.addressId) {
        localStorage.removeItem(USER_LOCATION_KEY);
        return DEFAULT_GUEST_LOCATION;
      }
      return prev;
    });
  }, []);

  const checkUserProfile = async () => {
    return authUser;
  };

  /**
   * Helper to unpack server cart payload into context state.
   * Defensive: if a non-null response omits `items`, refetch GET /cart instead
   * of wiping UI state to empty.
   */
  const resetCartState = useCallback(() => {
    setCart([]);
    setServerCartRaw(null);
    setServerTotals({
      subtotal: 0,
      totalItems: 0,
      deliveryFee: 0,
      tax: 0,
      discount: 0,
      total: 0,
      appliedCoupon: null,
      appliedCouponCode: null,
    });
  }, []);

  const applyServerCart = useCallback(
    async (serverCart) => {
      if (!serverCart) {
        resetCartState();
        return;
      }

      let resolved = serverCart;
      if (!Array.isArray(resolved.items)) {
        try {
          const refetched = await customerService.getCart();
          if (refetched && Array.isArray(refetched.items)) {
            resolved = refetched;
          } else {
            return;
          }
        } catch {
          return;
        }
      }

      setServerCartRaw(resolved);
      const formattedItems = resolved.items.map(mapCartItemFromBackend);
      setCart(formattedItems);
      setServerTotals({
        subtotal: Number(resolved.subtotal || 0),
        totalItems: Number(
          resolved.totalItems ??
            formattedItems.reduce((acc, it) => acc + (it.quantity || 1), 0)
        ),
        deliveryFee: Number(resolved.deliveryFee || 0),
        tax: Number(resolved.tax || 0),
        discount: Number(resolved.discount || 0),
        total: Number(resolved.total || 0),
        appliedCoupon: resolved.appliedCoupon || null,
        appliedCouponCode: resolved.appliedCouponCode || null,
      });
    },
    [resetCartState]
  );

  /**
   * Sync server cart on login / initial load (guarded against StrictMode parallel merge)
   */
  const prevUserRef = useRef(null);
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    if (authLoading) return;
    let isMounted = true;

    async function syncOnAuthChange() {
      if (user) {
        if (syncInFlightRef.current) return;
        syncInFlightRef.current = true;
        setCartLoading(true);
        try {
          // Check for guest cart to merge
          const guestRaw = localStorage.getItem(GUEST_CART_KEY);
          if (guestRaw) {
            try {
              const guestItems = JSON.parse(guestRaw);
              if (Array.isArray(guestItems) && guestItems.length > 0) {
                const mergePayload = guestItems
                  .filter((it) => it && (it.id || it.productId || it.slug || it.name))
                  .map((it) => {
                    const isIdUuid = it.id && UUID_REGEX.test(String(it.id));
                    const isProdIdUuid = it.productId && UUID_REGEX.test(String(it.productId));
                    const validUuid = isProdIdUuid ? String(it.productId) : isIdUuid ? String(it.id) : undefined;
                    const validSlug = it.slug || toSafeSlug(it.name) || undefined;
                    const itemObj = {
                      quantity: Math.min(20, Math.max(1, it.quantity || 1)),
                    };
                    if (validUuid) itemObj.productId = validUuid;
                    if (validSlug) itemObj.slug = validSlug;
                    const { storeId: sId, storeSlug: sSlug } = extractStoreInfo(it);
                    if (sId) itemObj.storeId = String(sId);
                    if (sSlug) itemObj.storeSlug = String(sSlug);
                    if (!itemObj.productId && !itemObj.slug) {
                      itemObj.slug = toSafeSlug(it.name || "item");
                    }
                    return itemObj;
                  });

                if (mergePayload.length > 0) {
                  await customerService.mergeCart(mergePayload);
                }
              }
            } catch (err) {
              console.warn("Guest cart merge error:", err);
            } finally {
              localStorage.removeItem(GUEST_CART_KEY);
            }
          }

          // Fetch authoritative server cart
          const serverCart = await customerService.getCart();
          if (isMounted) {
            await applyServerCart(serverCart);
          }
        } catch (err) {
          console.warn("Could not fetch server cart:", err);
          if (isMounted) {
            setCart([]);
          }
        } finally {
          syncInFlightRef.current = false;
          if (isMounted) setCartLoading(false);
        }
      } else {
        // Guest or logged out: hydrate from guest localStorage
        if (prevUserRef.current) {
          resetCartState();
          resetUserAddressLocation();
        }
        const guestRaw = localStorage.getItem(GUEST_CART_KEY);
        if (guestRaw) {
          try {
            const parsed = JSON.parse(guestRaw);
            if (Array.isArray(parsed)) {
              setCart(parsed);
              return;
            }
          } catch (e) {}
        }
        setCart([]);
      }
    }

    syncOnAuthChange();
    prevUserRef.current = user;

    return () => {
      isMounted = false;
    };
  }, [user, authLoading, applyServerCart, resetCartState, resetUserAddressLocation]);

  // Persist guest cart changes to localStorage when not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    }
  }, [cart, user, authLoading]);

  /**
   * Add Item to Cart
   */
  const addToCart = async (product, quantity = 1) => {
    if (!product) return;

    if (!user) {
      // Guest local cart (preserve per-store context so multi-store same-product items stay in their shop)
      const prodId = product.id || product.productId || product._id;
      if (!prodId) return;
      const { storeName, storeId, storeSlug, storeKey } = extractStoreInfo(product);

      setCart((prevCart) => {
        const existing = prevCart.find((item) => {
          if (!item || (item.id !== prodId && item.productId !== prodId && item._id !== prodId)) {
            return false;
          }
          const existingStoreKey = extractStoreInfo(item).storeKey;
          return existingStoreKey === storeKey;
        });
        if (existing) {
          return prevCart.map((item) =>
            item === existing
              ? { ...item, quantity: (item.quantity || 1) + quantity }
              : item
          );
        }
        return [
          ...prevCart,
          {
            ...product,
            id: prodId,
            itemId: `${prodId}::${storeKey || "default"}`,
            productId: product.productId || prodId,
            slug: product.slug,
            name: product.name,
            price: Number(product.price || 0),
            mrp: Number(product.mrp || product.oldPrice || product.price || 0),
            store: storeName,
            storeId,
            storeSlug,
            quantity,
          },
        ];
      });
      return;
    }

    // Authenticated: Server cart
    try {
      const isUuid = product.id && UUID_REGEX.test(String(product.id));
      const isProdIdUuid = product.productId && UUID_REGEX.test(String(product.productId));
      const validUuid = isProdIdUuid ? String(product.productId) : isUuid ? String(product.id) : undefined;
      const validSlug = product.slug || toSafeSlug(product.name);
      const { storeId, storeSlug } = extractStoreInfo(product);

      const serverCart = await customerService.addCartItem({
        productId: validUuid,
        slug: validSlug,
        storeId: storeId || undefined,
        storeSlug: storeSlug || undefined,
        quantity,
      });
      await applyServerCart(serverCart);
    } catch (err) {
      console.error("Failed to add item to server cart:", err);
      throw err;
    }
  };

  /**
   * Remove Item or decrease quantity by 1
   */
  const removeFromCart = async (id) => {
    if (!id) return;

    if (!user) {
      // Guest local cart
      setCart((prevCart) => {
        const existing =
          prevCart.find((item) => item && item.itemId === id) ||
          prevCart.find(
            (item) => item && (item.id === id || item.productId === id)
          );
        if (!existing) return prevCart;
        if ((existing.quantity || 1) <= 1) {
          return prevCart.filter((item) => item !== existing);
        }
        return prevCart.map((item) =>
          item === existing
            ? { ...item, quantity: item.quantity - 1 }
            : item
        );
      });
      return;
    }

    // Authenticated: find item to get itemId (match exact itemId first)
    const item =
      cart.find((it) => it.itemId === id) ||
      cart.find((it) => it.id === id || it.productId === id || it.slug === id);
    if (!item || !item.itemId) return;

    try {
      if ((item.quantity || 1) <= 1) {
        const serverCart = await customerService.removeCartItem(item.itemId);
        await applyServerCart(serverCart);
      } else {
        const serverCart = await customerService.updateCartItem(item.itemId, item.quantity - 1);
        await applyServerCart(serverCart);
      }
    } catch (err) {
      console.error("Failed to remove item from server cart:", err);
      throw err;
    }
  };

  /**
   * Update Quantity directly
   */
  const updateQuantity = async (id, qty) => {
    if (!id) return;

    if (!user) {
      // Guest local cart
      setCart((prevCart) => {
        const target =
          prevCart.find((item) => item && item.itemId === id) ||
          prevCart.find((item) => item && (item.id === id || item.productId === id));
        if (!target) return prevCart;
        if (qty <= 0) {
          return prevCart.filter((item) => item !== target);
        }
        return prevCart.map((item) =>
          item === target ? { ...item, quantity: qty } : item
        );
      });
      return;
    }

    // Authenticated: Server cart
    const item =
      cart.find((it) => it.itemId === id) ||
      cart.find((it) => it.id === id || it.productId === id || it.slug === id);
    if (!item || !item.itemId) return;

    try {
      const serverCart = await customerService.updateCartItem(item.itemId, qty);
      await applyServerCart(serverCart);
    } catch (err) {
      console.error("Failed to update item quantity on server cart:", err);
      throw err;
    }
  };

  /**
   * Clear entire cart
   */
  const clearCart = async () => {
    if (!user) {
      setCart([]);
      localStorage.removeItem(GUEST_CART_KEY);
      return;
    }

    try {
      await customerService.clearCart();
      resetCartState();
    } catch (err) {
      console.error("Failed to clear server cart:", err);
      resetCartState();
    }
  };

  /**
   * Apply Coupon Code
   */
  const applyCoupon = async (code) => {
    if (!user) {
      throw new Error("Please log in to apply coupons.");
    }
    const serverCart = await customerService.applyCoupon(code);
    await applyServerCart(serverCart);
    return serverCart;
  };

  /**
   * Remove Coupon Code
   */
  const removeCoupon = async () => {
    if (!user) return;
    const serverCart = await customerService.removeCoupon();
    await applyServerCart(serverCart);
    return serverCart;
  };

  /**
   * Refresh server cart manually
   */
  const refreshCart = async () => {
    if (!user) return null;
    try {
      const serverCart = await customerService.getCart();
      await applyServerCart(serverCart);
      return serverCart;
    } catch (err) {
      console.warn("Error refreshing server cart:", err);
      return null;
    }
  };

  const logoutUser = async () => {
    try {
      await authLogout();
    } catch (e) {
      console.warn("Logout failed", e);
    }
    resetCartState();
    resetUserAddressLocation();
  };

  // Local calculations for guest cart or fallback
  const guestCartCount = cart.reduce((total, item) => total + (item?.quantity || 0), 0);
  const guestCartTotal = cart.reduce(
    (total, item) => total + (Number(item?.price) || 0) * (item?.quantity || 0),
    0
  );
  const cartSavings = cart.reduce((total, item) => {
    const savingsPerItem = Math.max(0, (Number(item?.mrp) || Number(item?.price) || 0) - (Number(item?.price) || 0));
    return total + savingsPerItem * (item?.quantity || 0);
  }, 0);

  // Authoritative values when logged in, or local values when guest
  const cartCount = user ? serverTotals.totalItems : guestCartCount;
  const cartTotal = user ? serverTotals.subtotal : guestCartTotal;
  const deliveryFee = user ? serverTotals.deliveryFee : (guestCartTotal >= 299 || guestCartTotal === 0 ? 0 : 39);
  const tax = user ? serverTotals.tax : (guestCartTotal === 0 ? 0 : 15);
  const discount = user ? serverTotals.discount : 0;
  const grandTotal = user ? serverTotals.total : Math.max(0, guestCartTotal - discount + deliveryFee + tax);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        applyCoupon,
        removeCoupon,
        refreshCart,
        cartCount,
        cartTotal,
        cartSavings,
        deliveryFee,
        tax,
        discount,
        grandTotal,
        appliedCoupon: serverTotals.appliedCoupon,
        appliedCouponCode: serverTotals.appliedCouponCode,
        serverCartRaw,
        cartLoading,
        user,
        setUser,
        loadingUser,
        logoutUser,
        checkUserProfile,
        setShowLoginModal,
        userLocation,
        changeLocation,
      }}
    >
      {children}

      {/* Global Login Prompt Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[99999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl relative overflow-hidden text-center animate-[scaleUp_0.3s_ease-out]">
            <button
              onClick={() => setShowLoginModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-900 transition-colors w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X size={14} />
            </button>

            <div className="mt-2 mb-6">
              <div className="w-12 h-12 bg-[#ECFDF3] text-[#16A34A] rounded-full flex items-center justify-center mx-auto mb-3">
                <Lock size={20} />
              </div>
              <h2 className="text-lg font-black text-[#17231A] leading-snug">
                Login Required
              </h2>
              <p className="text-xs text-slate-500 font-semibold mt-1.5 max-w-[240px] mx-auto leading-relaxed">
                Please log in to add items to your cart, manage subscriptions, and track doorstep delivery.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowLoginModal(false)}
                className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-600 font-extrabold py-3 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <a
                href="/login"
                onClick={() => setShowLoginModal(false)}
                className="flex-1 bg-[#16A34A] hover:bg-[#15803D] text-white font-extrabold py-3 rounded-xl text-xs transition-colors inline-block text-center shadow-md cursor-pointer"
              >
                Login Now
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Global CSS for animations */}
      <style>{`
        @keyframes scaleUp {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

export default CartContext;
