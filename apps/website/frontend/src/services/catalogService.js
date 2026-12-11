import apiClient from "./apiClient.js";

const DEFAULT_PRODUCT_PLACEHOLDER =
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png";

const BROKEN_CLOUDINARY_SVG_MAP = {
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688066/fillcart/products/placeholder.png":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688044/fillcart/banners/grocery-hero-trimmed.png":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688052/fillcart/products/citrus-surface-cleaner.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688053/fillcart/products/citrus-surface-cleaner.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688058/fillcart/products/garden-green-peas.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688059/fillcart/products/garden-green-peas.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688064/fillcart/products/mixed-vegetables.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688065/fillcart/products/mixed-vegetables.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688066/fillcart/products/personal-care-kit.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688067/fillcart/products/personal-care-kit.png",
};

export function normalizeProductImageUrl(url) {
  if (!url || typeof url !== "string") return url;
  return BROKEN_CLOUDINARY_SVG_MAP[url] || url;
}

/**
 * Maps raw backend product to component-ready product shape.
 */
export function mapProduct(raw) {
  if (!raw) return null;

  const id = raw.id || raw.productId || raw._id || raw.slug;
  const slug = raw.slug || (raw.name ? raw.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : id);
  const price = Number(raw.price || 0);
  const mrp = Number(raw.mrp ?? raw.oldPrice ?? price);
  const oldPrice = mrp;
  const discountPercent =
    mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const rawImage =
    raw.image ||
    raw.primaryImageUrl ||
    (Array.isArray(raw.galleryImageUrls) && raw.galleryImageUrls.length > 0
      ? raw.galleryImageUrls[0]
      : DEFAULT_PRODUCT_PLACEHOLDER);
  const image = normalizeProductImageUrl(rawImage);

  const galleryImageUrls =
    Array.isArray(raw.galleryImageUrls) && raw.galleryImageUrls.length > 0
      ? raw.galleryImageUrls.map(normalizeProductImageUrl)
      : [image];

  return {
    ...raw,
    id,
    productId: id,
    slug,
    name: raw.name || "Product",
    brand: raw.brand || "Local",
    price,
    mrp,
    oldPrice,
    unit: raw.unit || "1 unit",
    description: raw.description || "",
    rating: Number(raw.rating || 0),
    reviewCount: Number(raw.reviewCount || 0),
    ratingCount: raw.reviewCount != null ? String(raw.reviewCount) : "0",
    inStock: raw.inStock !== false,
    countInStock: raw.countInStock ?? (raw.inStock === false ? 0 : 50),
    image,
    img: image,
    primaryImageUrl: image,
    galleryImageUrls,
    tagline: raw.tagline || "",
    boughtThisWeekText: raw.boughtThisWeekText || "",
    subcategory: raw.subcategory || raw.category?.name || "",
    category: raw.category || null,
    categoryId: raw.categoryId || raw.category?.id || null,
    categoryKey: raw.category?.slug || "",
    categoryName: raw.category?.name || "",
    store: raw.store?.name || raw.storeName || "",
    storeSlug: raw.store?.slug || "",
    storeId: raw.storeId || raw.store?.id || null,
    highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
    info: Array.isArray(raw.info) ? raw.info : [],
    packSizes: Array.isArray(raw.packSizes) ? raw.packSizes : [],
    optionsCount: Array.isArray(raw.packSizes) && raw.packSizes.length > 0 ? raw.packSizes.length : 1,
    discountPercent,
    badge: discountPercent > 0 ? `${discountPercent}% OFF` : "",
    discount: discountPercent > 0 ? `${discountPercent}% OFF` : "",
    off: discountPercent > 0 ? `${discountPercent}% off` : "",
    related: Array.isArray(raw.related) ? raw.related.map(mapProduct) : [],
  };
}

/**
 * Maps raw backend store to component-ready store shape.
 */
export function mapStore(raw) {
  if (!raw) return null;

  const id = raw.id || raw.slug;
  const slug = raw.slug || (raw.name ? raw.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : id);
  const deliveryTimeEstimate =
    raw.deliveryTimeEstimate ||
    (raw.deliveryTimeMin && raw.deliveryTimeMax
      ? `${raw.deliveryTimeMin}-${raw.deliveryTimeMax} min`
      : "15-25 min");

  const distanceKm = raw.distanceKm != null ? Number(raw.distanceKm) : null;
  const distance = distanceKm != null ? `${distanceKm.toFixed(1)} km` : null;

  const products = Array.isArray(raw.products) ? raw.products.map(mapProduct) : [];

  // Derive sections from products if not provided
  let sections = raw.sections;
  if (!sections && products.length > 0) {
    const subcatMap = new Map();
    products.forEach((p) => {
      const subName = p.subcategory || p.categoryName || "General";
      const subSlug = subName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (!subcatMap.has(subSlug)) {
        subcatMap.set(subSlug, {
          id: subSlug,
          title: subName,
          products: [],
        });
      }
      subcatMap.get(subSlug).products.push(p);
    });
    sections = Array.from(subcatMap.values());
  }

  return {
    ...raw,
    id,
    slug,
    name: raw.name || "Store",
    category: raw.category || raw.tags || "",
    tags: raw.tags || raw.category || "",
    rating: Number(raw.rating || 0),
    reviewCount: Number(raw.reviewCount || 0),
    ratingCount: raw.ratingCount != null ? raw.ratingCount : (raw.reviewCount || 0),
    freeDeliveryAbove: raw.freeDeliveryAbove ?? raw.freeDeliveryThreshold ?? 199,
    freeDeliveryThreshold: raw.freeDeliveryThreshold ?? raw.freeDeliveryAbove ?? 199,
    deliveryTime: deliveryTimeEstimate,
    deliveryTimeEstimate,
    isOpen: raw.isOpen !== false,
    distance,
    distanceKm,
    isVerified: raw.isVerified !== false,
    cover: raw.cover || raw.coverImageUrl || "",
    logo: raw.logo || raw.logoImageUrl || raw.cover || "",
    address: raw.address || "",
    phone: raw.phone || "",
    openHours: raw.openHours || "7 AM – 11 PM",
    products,
    sections: sections || [],
  };
}

/**
 * Maps raw backend offer to component-ready offer shape.
 */
export function mapOffer(raw) {
  if (!raw) return null;

  const headline = raw.headline || raw.title || raw.discountText || "";
  return {
    ...raw,
    id: raw.id,
    type: raw.type || "BANK",
    name: raw.name || raw.partnerName || "Payment Offer",
    headline,
    code: raw.code || "",
    details: Array.isArray(raw.details)
      ? raw.details
      : raw.description
      ? [raw.description]
      : [],
    validTill: raw.validTill || raw.validUntil || "[date]",
    termsUrl: raw.termsUrl || "/terms",
  };
}

/**
 * Maps raw backend category to component-ready category shape.
 */
export function mapCategory(raw) {
  if (!raw) return null;

  const heroImage =
    raw.heroImage ||
    raw.banner ||
    raw.imageUrl ||
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/banners/category-hero.svg";

  return {
    ...raw,
    id: raw.id,
    slug: raw.slug,
    name: raw.name || "Category",
    subtitle: raw.subtitle || "",
    position: raw.position || 1,
    imageUrl: raw.imageUrl || heroImage,
    heroImage,
    banner: raw.banner || heroImage,
    hero: raw.hero || {
      title: raw.heroTitle || raw.name || "Groceries for Your Daily Needs",
      subtitle:
        raw.heroSubtitle ||
        raw.subtitle ||
        "Fresh fruits & vegetables, dairy, snacks, staples and more — all at great prices.",
      image: heroImage,
    },
    subcategories: Array.isArray(raw.subcategories) ? raw.subcategories : [],
    brands: Array.isArray(raw.brands) ? raw.brands : [],
    priceRange: raw.priceRange || { min: 0, max: 1000 },
  };
}

/**
 * Catalog Service API calls
 */
export const catalogService = {
  /**
   * Home data: banners, categories, sections (popular, chill-frozen, daily-care, home-essentials)
   */
  async getHome() {
    const data = await apiClient.get("/home");
    return {
      banners: Array.isArray(data?.banners) ? data.banners : [],
      categories: Array.isArray(data?.categories) ? data.categories.map(mapCategory) : [],
      sections: Array.isArray(data?.sections)
        ? data.sections.map((sec) => ({
            ...sec,
            products: Array.isArray(sec.products) ? sec.products.map(mapProduct) : [],
          }))
        : [],
    };
  },

  /**
   * List stores with optional search query, lat, lng, sort
   */
  async getStores(params = {}) {
    const query = {};
    if (params.q) query.q = params.q;
    if (params.lat != null && params.lng != null) {
      query.lat = params.lat;
      query.lng = params.lng;
    }
    if (params.sort) query.sort = params.sort;

    const data = await apiClient.get("/stores", { params: query });
    const list = Array.isArray(data) ? data : data?.items || [];
    return list.map(mapStore);
  },

  /**
   * Single store detail by slug with optional customer coordinates
   */
  async getStore(slug, params = {}) {
    const query = {};
    if (params.lat != null && params.lng != null) {
      query.lat = params.lat;
      query.lng = params.lng;
    }
    const data = await apiClient.get(`/stores/${encodeURIComponent(slug)}`, { params: query });
    return mapStore(data);
  },

  /**
   * Filtered products catalog
   * Limit is clamped to max 50 per API contract
   */
  async getProducts(params = {}) {
    const query = {};
    if (params.category && params.category !== "all") query.category = params.category;
    if (params.store && params.store !== "all") query.store = params.store;
    if (params.brand) query.brand = params.brand;
    if (params.subcategory) query.subcategory = params.subcategory;
    if (params.inStock != null) query.inStock = params.inStock;
    if (params.minPrice != null) query.minPrice = params.minPrice;
    if (params.maxPrice != null) query.maxPrice = params.maxPrice;
    if (params.q || params.search) query.q = params.q || params.search;
    if (params.sort) query.sort = params.sort;
    if (params.page != null) query.page = params.page;

    const rawLimit = Number(params.limit) || 20;
    query.limit = Math.min(Math.max(rawLimit, 1), 50);

    const data = await apiClient.get("/products", { params: query });
    const rawItems = Array.isArray(data) ? data : data?.items || [];
    return {
      items: rawItems.map(mapProduct),
      page: data?.page || 1,
      limit: data?.limit || query.limit,
      total: data?.total ?? rawItems.length,
      totalPages: data?.totalPages || 1,
    };
  },

  /**
   * Single product detail by slug
   */
  async getProduct(slug) {
    const data = await apiClient.get(`/products/${encodeURIComponent(slug)}`);
    return mapProduct(data);
  },

  /**
   * Product reviews list & summary
   */
  async getProductReviews(slugOrId, { page = 1, limit = 5 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 20);
    const data = await apiClient.get(`/products/${encodeURIComponent(slugOrId)}/reviews`, {
      params: { page, limit: safeLimit },
    });
    return {
      items: Array.isArray(data?.items) ? data.items : (Array.isArray(data?.reviews) ? data.reviews : []),
      summary: data?.summary || { average: 0, count: 0, distribution: {} },
      pagination: data?.pagination || { page: 1, limit: safeLimit, total: 0, totalPages: 1 },
    };
  },

  /**
   * Categories list
   */
  async getCategories(params = {}) {
    const data = await apiClient.get("/categories", { params });
    const list = Array.isArray(data) ? data : data?.items || [];
    return list.map(mapCategory);
  },

  /**
   * Single category detail by slug
   */
  async getCategory(slug) {
    const data = await apiClient.get(`/categories/${encodeURIComponent(slug)}`);
    return mapCategory(data);
  },

  /**
   * Payment & wallet offers
   */
  async getOffers(params = {}) {
    const query = {};
    if (params.type) query.type = params.type;
    const data = await apiClient.get("/offers", { params: query });
    const list = Array.isArray(data) ? data : [];
    return list.map(mapOffer);
  },

  /**
   * Search endpoint: returns { products, stores, categories }
   * Clamped to limit max 50
   */
  async search(params = {}) {
    const query = {
      q: params.q || params.search || "",
      limit: Math.min(Math.max(Number(params.limit) || 8, 1), 50),
    };
    if (params.category && params.category !== "all") query.category = params.category;
    if (params.store && params.store !== "all") query.store = params.store;

    const data = await apiClient.get("/search", { params: query });
    return {
      products: Array.isArray(data?.products) ? data.products.map(mapProduct) : [],
      stores: Array.isArray(data?.stores) ? data.stores.map(mapStore) : [],
      categories: Array.isArray(data?.categories) ? data.categories.map(mapCategory) : [],
    };
  },

  /**
   * Search suggestions for navbar / autocomplete
   */
  async getSearchSuggestions(q) {
    if (!q || !q.trim()) return [];
    const data = await apiClient.get("/search/suggestions", {
      params: { q: q.trim() },
    });
    return Array.isArray(data) ? data : [];
  },
};

export default catalogService;
