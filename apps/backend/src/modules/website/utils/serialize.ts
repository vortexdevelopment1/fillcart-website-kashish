interface DecimalLike {
  toNumber: () => number;
}

export interface UserCoords {
  lat?: number | string | null;
  lng?: number | string | null;
}

/**
 * Recursively converts Prisma Decimal and Date objects into standard JavaScript
 * numbers and ISO date strings, preserving camelCase fields.
 */
export function serialize(val: unknown): unknown {
  if (val === null || val === undefined) {
    return val;
  }
  if (typeof val === "object" && typeof (val as DecimalLike).toNumber === "function") {
    return (val as DecimalLike).toNumber();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serialize);
  }
  if (typeof val === "object") {
    const res: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      res[k] = serialize(v);
    }
    return res;
  }
  return val;
}

/**
 * Calculates Great-Circle distance between two coordinates in kilometers (Haversine formula),
 * rounded to 1 decimal place.
 */
export function calculateDistanceKm(
  lat1: number | string | null | undefined,
  lon1: number | string | null | undefined,
  lat2: number | string | null | undefined,
  lon2: number | string | null | undefined
): number | null {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) {
    return null;
  }
  const nLat1 = Number(lat1);
  const nLon1 = Number(lon1);
  const nLat2 = Number(lat2);
  const nLon2 = Number(lon2);
  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) {
    return null;
  }

  const R = 6371; // Earth's mean radius in km
  const dLat = ((nLat2 - nLat1) * Math.PI) / 180;
  const dLon = ((nLon2 - nLon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((nLat1 * Math.PI) / 180) *
      Math.cos((nLat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  return Math.round(dist * 10) / 10;
}

/**
 * Evaluates whether a store is currently open based on an openHours string
 * in Indian Standard Time (IST - Asia/Kolkata).
 * Supports formats: "7 AM – 11 PM", "7:00 AM - 11:00 PM", "07:00 - 23:00".
 */
export function checkIsOpen(openHours: string | null | undefined): boolean {
  if (!openHours || typeof openHours !== "string") {
    return true; // Default fallback to open if not specified
  }

  try {
    const now = new Date();
    const istString = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const istDate = new Date(istString);
    const currentMinutes = istDate.getHours() * 60 + istDate.getMinutes();

    const clean = openHours.replace(/[\u2013\u2014]/g, "-").toLowerCase();
    const parts = clean.split("-").map((p) => p.trim());
    if (parts.length !== 2) return true;

    function parseTimeToMinutes(t: string): number {
      const isPm = t.includes("pm");
      const isAm = t.includes("am");
      const nums = t.replace(/[^\d:]/g, "").trim().split(":");
      let h = parseInt(nums[0] ?? "0", 10);
      const m = nums[1] ? parseInt(nums[1], 10) : 0;
      if (isPm && h < 12) h += 12;
      if (isAm && h === 12) h = 0;
      return h * 60 + m;
    }

    const openMin = parseTimeToMinutes(parts[0]!);
    const closeMin = parseTimeToMinutes(parts[1]!);

    if (openMin <= closeMin) {
      return currentMinutes >= openMin && currentMinutes <= closeMin;
    } else {
      // Overnight opening window (e.g. 7 PM - 2 AM)
      return currentMinutes >= openMin || currentMinutes <= closeMin;
    }
  } catch {
    return true;
  }
}

const BROKEN_CLOUDINARY_SVG_MAP: Record<string, string> = {
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688052/fillcart/products/citrus-surface-cleaner.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688053/fillcart/products/citrus-surface-cleaner.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688058/fillcart/products/garden-green-peas.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688059/fillcart/products/garden-green-peas.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688064/fillcart/products/mixed-vegetables.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688065/fillcart/products/mixed-vegetables.png",
  "https://res.cloudinary.com/l44x18ko/image/upload/v1795688066/fillcart/products/personal-care-kit.svg":
    "https://res.cloudinary.com/l44x18ko/image/upload/v1795688067/fillcart/products/personal-care-kit.png",
};

export function normalizeProductImageUrl<T>(url: T): T | string {
  if (!url || typeof url !== "string") return url;
  return BROKEN_CLOUDINARY_SVG_MAP[url] || url;
}

/**
 * Standardizes product objects so both database fields and frontend conventions
 * (e.g. image, oldPrice, packSizes, highlights, info) are cleanly populated.
 */
export function formatProduct(p: unknown): Record<string, unknown> | null {
  if (!p) return null;
  const s = serialize(p) as Record<string, unknown>;
  const primaryImageUrl = normalizeProductImageUrl(s.primaryImageUrl);
  const galleryImageUrls = Array.isArray(s.galleryImageUrls)
    ? s.galleryImageUrls.map(normalizeProductImageUrl)
    : s.galleryImageUrls;
  return {
    ...s,
    primaryImageUrl,
    galleryImageUrls,
    image: primaryImageUrl || normalizeProductImageUrl(s.image) || "",
    oldPrice: s.mrp ?? s.oldPrice ?? s.price,
    tagline: s.tagline || null,
    boughtThisWeekText: s.boughtThisWeekText || null,
    highlights: s.highlights || null,
    info: s.info || null,
    packSizes: s.packSizes || null,
    subcategory: s.subcategory || null,
  };
}

/**
 * Standardizes store objects with cover, logo, ratingCount, freeDeliveryAbove,
 * isOpen, deliveryTimeEstimate and computed distanceKm.
 */
export function formatStore(st: unknown, userCoords: UserCoords | null = null): Record<string, unknown> | null {
  if (!st) return null;
  const s = serialize(st) as Record<string, unknown>;

  const deliveryTimeEstimate =
    s.deliveryTimeMin && s.deliveryTimeMax
      ? `${s.deliveryTimeMin}-${s.deliveryTimeMax} min`
      : s.deliveryTimeMin
      ? `${s.deliveryTimeMin} min`
      : "10-20 min";

  const distanceKm =
    userCoords?.lat != null && userCoords?.lng != null && s.latitude != null && s.longitude != null
      ? calculateDistanceKm(
          userCoords.lat,
          userCoords.lng,
          s.latitude as number | string,
          s.longitude as number | string
        )
      : null;

  return {
    ...s,
    cover: s.coverImageUrl || s.cover || "",
    logo: s.logoImageUrl || s.logo || "",
    ratingCount: s.reviewCount ?? 0,
    freeDeliveryAbove: s.freeDeliveryThreshold ?? 0,
    isOpen: checkIsOpen(s.openHours as string | null | undefined),
    deliveryTimeEstimate,
    distanceKm,
    isVerified: Boolean(s.isVerified),
    tags: s.tags || null,
  };
}

/**
 * Standardizes offer objects with aliases expected by frontend paymentOffersData.
 */
export function formatOffer(o: unknown): Record<string, unknown> | null {
  if (!o) return null;
  const s = serialize(o) as Record<string, unknown>;
  return {
    ...s,
    name: s.partnerName || s.name || "",
    headline: s.title || s.headline || "",
    validTill: s.validUntil || s.validTill || null,
    details: Array.isArray(s.details) ? s.details : (s.description ? [s.description] : []),
    termsUrl: s.termsUrl || "/terms",
  };
}
