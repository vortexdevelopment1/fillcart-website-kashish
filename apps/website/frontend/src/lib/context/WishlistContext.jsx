import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import customerService from "../../services/customerService.js";
import { normalizeProductImageUrl } from "../../services/catalogService.js";
import { useCart } from "./CartContext.jsx";

const WishlistContext = createContext(null);

const GUEST_WISHLIST_KEY = "fillcarts_guest_wishlist";

function extractDisplayString(val) {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object") {
    return val.name || val.title || val.slug || "";
  }
  return String(val);
}

function formatWishlistItem(item) {
  if (!item) return null;
  const product = item.product || {};
  const storeName =
    extractDisplayString(product.store) ||
    extractDisplayString(item.store) ||
    product.storeName ||
    "";
  const brandName =
    extractDisplayString(product.brand) ||
    extractDisplayString(item.brand) ||
    "";
  const categoryName =
    product.categoryName ||
    extractDisplayString(product.category) ||
    extractDisplayString(item.categoryName) ||
    extractDisplayString(item.category) ||
    "";
  const categoryKey =
    product.categoryKey ||
    (typeof product.category === "object" ? product.category?.slug || "" : "") ||
    item.categoryKey ||
    "";

  return {
    ...product,
    id: product.id || item.productId || item.id,
    productId: item.productId || product.id,
    wishlistId: item.id,
    slug: product.slug || item.slug,
    name: product.name || item.name || "Product",
    price: Number(product.price ?? item.price ?? 0),
    mrp: Number(product.mrp ?? product.oldPrice ?? item.mrp ?? 0),
    image: normalizeProductImageUrl(product.image || product.primaryImageUrl || item.image || ""),
    store: storeName,
    brand: brandName,
    categoryKey,
    categoryName,
    wishlistedAt: item.createdAt || new Date().toISOString(),
  };
}

export function WishlistProvider({ children }) {
  const { user, loadingUser, setShowLoginModal } = useCart() || {};
  const [wishlist, setWishlist] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(GUEST_WISHLIST_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Fetch wishlist from backend (if logged in) or from localStorage (if guest)
   */
  const fetchWishlist = useCallback(async () => {
    if (!user) {
      const stored = localStorage.getItem(GUEST_WISHLIST_KEY);
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setWishlist(parsed);
            return;
          }
        } catch (err) {}
      }
      setWishlist([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const serverItems = await customerService.getWishlist();
      const formatted = (serverItems || []).map(formatWishlistItem).filter(Boolean);
      setWishlist(formatted);
    } catch (err) {
      console.warn("Failed to load wishlist from server:", err);
      setError(err?.message || "Could not load wishlist");
      setWishlist([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  /**
   * Handle user login: merge guest wishlist into server wishlist
   */
  const prevUserRef = useRef(null);

  useEffect(() => {
    if (loadingUser) return;
    let isMounted = true;

    async function syncOnLogin() {
      if (user && !prevUserRef.current) {
        // User just logged in: check guest wishlist
        const stored = localStorage.getItem(GUEST_WISHLIST_KEY);
        if (stored) {
          try {
            const guestItems = JSON.parse(stored);
            if (Array.isArray(guestItems) && guestItems.length > 0) {
              const productIds = guestItems
                .map((it) => it.productId || it.slug || it.id)
                .filter(Boolean);

              if (productIds.length > 0) {
                await customerService.mergeWishlist(productIds);
              }
            }
          } catch (mergeErr) {
            console.warn("Guest wishlist merge error:", mergeErr);
          } finally {
            localStorage.removeItem(GUEST_WISHLIST_KEY);
          }
        }
      }
      prevUserRef.current = user;
      if (isMounted) {
        fetchWishlist();
      }
    }

    syncOnLogin();

    return () => {
      isMounted = false;
    };
  }, [user, loadingUser, fetchWishlist]);

  // Persist guest wishlist to localStorage when not authenticated
  useEffect(() => {
    if (!loadingUser && !user) {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(wishlist));
    }
  }, [wishlist, user, loadingUser]);

  /**
   * Check if a product ID or slug is in wishlist
   */
  const isInWishlist = useCallback(
    (identifier) => {
      if (!identifier) return false;
      const target = String(identifier).trim().toLowerCase();
      return wishlist.some((item) => {
        if (!item) return false;
        const itemId = String(item.id || "").trim().toLowerCase();
        const prodId = String(item.productId || "").trim().toLowerCase();
        const slug = String(item.slug || "").trim().toLowerCase();
        return itemId === target || prodId === target || slug === target;
      });
    },
    [wishlist]
  );

  /**
   * Add product to wishlist
   */
  const addToWishlist = async (product) => {
    if (!product) return false;
    const prodId = product.productId || product.id;
    const slug = product.slug;
    if (!prodId && !slug) return false;

    if (!user) {
      // Guest local wishlist
      setWishlist((prev) => {
        const exists = prev.some(
          (item) =>
            item &&
            (String(item.id) === String(prodId) ||
              String(item.productId) === String(prodId) ||
              String(item.slug) === String(slug))
        );
        if (exists) return prev;
        return [
          {
            ...product,
            id: prodId || slug,
            productId: prodId,
            slug,
            store: extractDisplayString(product.store) || product.storeName || "",
            brand: extractDisplayString(product.brand) || "",
            categoryName: product.categoryName || extractDisplayString(product.category) || "",
            wishlistedAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
      return true;
    }

    // Authenticated: Call backend
    try {
      const createdItem = await customerService.addWishlistItem({
        productId: prodId,
        slug,
      });
      const formatted = formatWishlistItem(createdItem);
      if (formatted) {
        setWishlist((prev) => [formatted, ...prev.filter((it) => it.id !== formatted.id)]);
      } else {
        await fetchWishlist();
      }
      return true;
    } catch (err) {
      console.error("Failed to add to server wishlist:", err);
      throw err;
    }
  };

  /**
   * Remove product from wishlist
   */
  const removeFromWishlist = async (productIdOrSlug) => {
    if (!productIdOrSlug) return false;
    const target = String(productIdOrSlug).trim().toLowerCase();

    if (!user) {
      // Guest local wishlist
      setWishlist((prev) =>
        prev.filter((item) => {
          if (!item) return false;
          const itemId = String(item.id || "").trim().toLowerCase();
          const prodId = String(item.productId || "").trim().toLowerCase();
          const slug = String(item.slug || "").trim().toLowerCase();
          return itemId !== target && prodId !== target && slug !== target;
        })
      );
      return true;
    }

    // Authenticated: Call backend DELETE /wishlist/items/:productId
    try {
      // Optimistic update
      setWishlist((prev) =>
        prev.filter((item) => {
          if (!item) return false;
          const itemId = String(item.id || "").trim().toLowerCase();
          const prodId = String(item.productId || "").trim().toLowerCase();
          const slug = String(item.slug || "").trim().toLowerCase();
          return itemId !== target && prodId !== target && slug !== target;
        })
      );
      await customerService.removeWishlistItem(productIdOrSlug);
      return true;
    } catch (err) {
      console.error("Failed to remove from server wishlist:", err);
      await fetchWishlist();
      throw err;
    }
  };

  /**
   * Toggle wishlist status for a product
   */
  const toggleWishlist = async (product) => {
    if (!product) return false;
    if (!user) {
      if (typeof setShowLoginModal === "function") {
        setShowLoginModal(true);
      }
      return false;
    }

    const prodId = product.productId || product.id || product.slug;
    if (!prodId) return false;

    if (isInWishlist(prodId)) {
      await removeFromWishlist(prodId);
      return false; // Removed
    } else {
      await addToWishlist(product);
      return true; // Added
    }
  };

  const wishlistCount = wishlist.length;

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount,
        loading,
        error,
        isInWishlist,
        addToWishlist,
        removeFromWishlist,
        toggleWishlist,
        fetchWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return context;
}

export default WishlistContext;
