import { Prisma, type PrismaClient } from "../../src/database/generated/client/client.js";
import { SHOP_BY_CATEGORY } from "../../src/modules/website/data/shopByCategory.js";
import { categoryPages } from "../../src/modules/website/data/categoryPageData.js";
import { stores } from "../../src/modules/website/data/storesData.js";
import { homeBanners } from "../../src/modules/website/data/homeBannersData.js";
import { bankOffers, walletOffers } from "../../src/modules/website/data/paymentOffersData.js";
import {
  popularRightNow,
  homeEssentials,
  dailyCare,
  frozenFood,
} from "../../src/modules/website/data/homeProductsData.js";
import { POPULAR_PRODUCTS } from "../../src/modules/website/data/popularProducts.js";
import { CHILL_FROZEN_PRODUCTS } from "../../src/modules/website/data/chillFrozenProducts.js";
import { DAILY_CARE_PRODUCTS } from "../../src/modules/website/data/dailyCareProducts.js";
import { HOME_ESSENTIALS_PRODUCTS } from "../../src/modules/website/data/homeEssentialsProducts.js";
import { toSlug } from "../../src/modules/website/data/productLookup.js";
import { productOverrides } from "../../src/modules/website/data/productDetailData.js";
import { BLOG_POSTS } from "../../src/modules/website/data/blogData.js";

interface FlagOverrides {
  isPopular?: boolean;
  isHomeEssential?: boolean;
  isDailyCare?: boolean;
  isFrozen?: boolean;
}

interface RawSeedProduct {
  slug?: string;
  name: string;
  brand?: string;
  price?: number | string;
  oldPrice?: number | string;
  mrp?: number | string;
  unit?: string;
  description?: string;
  rating?: number | string;
  ratingCount?: number | string;
  reviewCount?: number | string;
  inStock?: boolean;
  image?: string;
  primaryImageUrl?: string;
  categorySlug?: string;
  categoryKey?: string;
  section?: string;
  subcategory?: string;
  tagline?: string;
  boughtThisWeek?: string;
  highlights?: unknown;
  info?: unknown;
  packSizes?: unknown;
  isPopular?: boolean;
  isHomeEssential?: boolean;
  isDailyCare?: boolean;
  isFrozen?: boolean;
}

interface ProductOverrideEntry {
  tagline?: string;
  boughtThisWeek?: string;
  highlights?: unknown;
  info?: unknown;
  packSizes?: unknown;
}

interface MergedProduct {
  slug: string;
  name: string;
  brand: string;
  price: number;
  mrp: number;
  unit: string;
  description: string;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  primaryImageUrl: string | null;
  galleryImageUrls: string[];
  categorySlug: string | null;
  subcategory: string | null;
  tagline: string | null;
  boughtThisWeekText: string | null;
  highlights: unknown;
  info: unknown;
  packSizes: unknown;
  isPopular: boolean;
  isHomeEssential: boolean;
  isDailyCare: boolean;
  isFrozen: boolean;
}

export async function seedWebsiteData(prisma: PrismaClient): Promise<void> {
  console.log("🌱 Starting customer database seeding...");

  // 1. Seed Categories
  console.log("Seeding categories...");
  const categoryMap = new Map<string, string>();
  const categoryPagesMap = categoryPages as Record<
    string,
    {
      hero?: { title?: string; titleHighlight?: string; subtitle?: string; image?: string };
      products?: RawSeedProduct[];
    }
  >;

  // Primary categories from SHOP_BY_CATEGORY (exact Figma order and tokens)
  for (const cat of SHOP_BY_CATEGORY) {
    const slug = cat.slug;
    const pageData = categoryPagesMap[slug];
    const category = await prisma.websiteCategory.upsert({
      where: { slug },
      update: {
        name: cat.label,
        position: cat.position,
        imageUrl: cat.image,
        colorToken: cat.colorToken,
        heroImage: pageData?.hero?.image || null,
        heroTitle: pageData?.hero?.title || null,
        heroSubtitle: pageData?.hero?.subtitle || null,
        isFeatured: true,
        isActive: true,
      },
      create: {
        slug,
        name: cat.label,
        position: cat.position,
        imageUrl: cat.image,
        colorToken: cat.colorToken,
        heroImage: pageData?.hero?.image || null,
        heroTitle: pageData?.hero?.title || null,
        heroSubtitle: pageData?.hero?.subtitle || null,
        isFeatured: true,
        isActive: true,
      },
    });
    categoryMap.set(slug, category.id);
    if (cat.alternateSlugs) {
      for (const alt of cat.alternateSlugs) {
        categoryMap.set(alt, category.id);
      }
    }
  }

  // Any remaining categories from categoryPages
  let extraPos = 20;
  for (const [key, pageData] of Object.entries(categoryPagesMap)) {
    const slug = key;
    if (!categoryMap.has(slug)) {
      const name = pageData.hero?.titleHighlight || pageData.hero?.title || key;
      const category = await prisma.websiteCategory.upsert({
        where: { slug },
        update: {
          name,
          subtitle: pageData.hero?.subtitle || null,
          position: extraPos++,
          imageUrl: pageData.hero?.image || null,
          heroImage: pageData.hero?.image || null,
          heroTitle: pageData.hero?.title || null,
          heroSubtitle: pageData.hero?.subtitle || null,
          isActive: true,
        },
        create: {
          slug,
          name,
          subtitle: pageData.hero?.subtitle || null,
          position: extraPos++,
          imageUrl: pageData.hero?.image || null,
          heroImage: pageData.hero?.image || null,
          heroTitle: pageData.hero?.title || null,
          heroSubtitle: pageData.hero?.subtitle || null,
          isActive: true,
        },
      });
      categoryMap.set(slug, category.id);
    }
  }
  console.log(`✓ Seeded ${categoryMap.size} categories.`);

  // 2. Seed Stores
  console.log("Seeding stores...");
  const storeMap = new Map<string, string>();

  const STORE_GEO_CONFIG: Record<string, { latitude: number; longitude: number; deliveryTimeMin: number }> = {
    "fresh-mart-supermarket": { latitude: 22.758387, longitude: 75.899217, deliveryTimeMin: 12 },
    "daily-needs-express": { latitude: 22.745033, longitude: 75.901222, deliveryTimeMin: 18 },
    "indore-grocery": { latitude: 22.742966, longitude: 75.884298, deliveryTimeMin: 20 },
    "sharma-super-store": { latitude: 22.764283, longitude: 75.879505, deliveryTimeMin: 24 },
    "city-mart": { latitude: 22.753298, longitude: 75.91613, deliveryTimeMin: 28 },
    "green-leaf-farm-organics": { latitude: 22.730007, longitude: 75.89149, deliveryTimeMin: 30 },
    "medplus-pharmacy-wellness": { latitude: 22.751024, longitude: 75.865527, deliveryTimeMin: 34 },
    "city-artisan-bakery": { latitude: 22.781097, longitude: 75.901779, deliveryTimeMin: 38 },
  };

  for (const st of stores) {
    const slug = st.slug;
    const geo = STORE_GEO_CONFIG[slug];
    const delivMin = geo?.deliveryTimeMin ?? (parseInt(String(st.deliveryTime || "20").replace(/[^0-9]/g, "")) || 20);
    const revCount = parseInt(String(st.ratingCount || "0").replace(/[^0-9]/g, "")) || 0;

    const store = await prisma.websiteStore.upsert({
      where: { slug },
      update: {
        name: st.name,
        category: st.tags || st.eyebrow || "Grocery & Essentials",
        rating: st.rating || 4.8,
        reviewCount: revCount,
        address: st.address && st.address !== "[Shop no., street, area, city, PIN]" ? st.address : "Indore, Madhya Pradesh",
        latitude: geo?.latitude ?? null,
        longitude: geo?.longitude ?? null,
        deliveryTimeMin: delivMin,
        deliveryTimeMax: delivMin + 10,
        minOrderAmount: st.minOrder || 0,
        freeDeliveryThreshold: st.freeDeliveryAbove || 199,
        phone: st.phone && st.phone !== "[Phone number]" ? st.phone : "+91 98765 43210",
        openHours: st.hours || "7 AM – 11 PM",
        coverImageUrl: st.cover || null,
        logoImageUrl: st.logo || null,
        isVerified: Boolean(st.verified !== false),
        tags: st.tags ? st.tags : Prisma.DbNull,
        isActive: true,
      },
      create: {
        slug,
        name: st.name,
        category: st.tags || st.eyebrow || "Grocery & Essentials",
        rating: st.rating || 4.8,
        reviewCount: revCount,
        address: st.address && st.address !== "[Shop no., street, area, city, PIN]" ? st.address : "Indore, Madhya Pradesh",
        latitude: geo?.latitude ?? null,
        longitude: geo?.longitude ?? null,
        deliveryTimeMin: delivMin,
        deliveryTimeMax: delivMin + 10,
        minOrderAmount: st.minOrder || 0,
        freeDeliveryThreshold: st.freeDeliveryAbove || 199,
        phone: st.phone && st.phone !== "[Phone number]" ? st.phone : "+91 98765 43210",
        openHours: st.hours || "7 AM – 11 PM",
        coverImageUrl: st.cover || null,
        logoImageUrl: st.logo || null,
        isVerified: Boolean(st.verified !== false),
        tags: st.tags ? st.tags : Prisma.DbNull,
        isActive: true,
      },
    });
    storeMap.set(slug, store.id);
  }
  console.log(`✓ Seeded ${storeMap.size} stores.`);

  const defaultStoreId = storeMap.get("fresh-mart-supermarket") || storeMap.values().next().value;

  // 3. Merge and Seed Products
  console.log("Merging and seeding products across all source lists...");

  const mergedProducts = new Map<string, MergedProduct>();
  const overridesMap = productOverrides as Record<string, ProductOverrideEntry>;

  function addOrMergeProduct(rawProd: RawSeedProduct | null | undefined, flagOverrides: FlagOverrides = {}): void {
    if (!rawProd) return;
    const slug = rawProd.slug || toSlug(rawProd.name);
    if (!slug) return;

    const existing = mergedProducts.get(slug);
    if (!existing) {
      const override = overridesMap[slug] || {};
      const resolvedImage = rawProd.image || rawProd.primaryImageUrl || null;
      mergedProducts.set(slug, {
        slug,
        name: rawProd.name,
        brand: rawProd.brand || "Local",
        price: Number(rawProd.price) || 0,
        mrp: Number(rawProd.oldPrice) || Number(rawProd.mrp) || Number(rawProd.price) || 0,
        unit: rawProd.unit || "1 unit",
        description: rawProd.description || `Fresh and verified ${rawProd.name} delivered quickly to your doorstep.`,
        rating: Number(rawProd.rating) || 4.8,
        reviewCount: parseInt(String(rawProd.ratingCount || rawProd.reviewCount || "0").replace(/[^0-9]/g, "")) || 0,
        inStock: rawProd.inStock !== false,
        primaryImageUrl: resolvedImage,
        galleryImageUrls: resolvedImage ? [resolvedImage] : [],
        categorySlug: rawProd.categorySlug || rawProd.categoryKey || rawProd.section || null,
        subcategory: rawProd.subcategory || null,
        tagline: override.tagline || rawProd.tagline || null,
        boughtThisWeekText: override.boughtThisWeek || rawProd.boughtThisWeek || null,
        highlights: override.highlights || rawProd.highlights || null,
        info: override.info || rawProd.info || null,
        packSizes: override.packSizes || rawProd.packSizes || null,
        isPopular: Boolean(flagOverrides.isPopular || rawProd.isPopular),
        isHomeEssential: Boolean(flagOverrides.isHomeEssential || rawProd.isHomeEssential),
        isDailyCare: Boolean(flagOverrides.isDailyCare || rawProd.isDailyCare),
        isFrozen: Boolean(flagOverrides.isFrozen || rawProd.isFrozen),
      });
    } else {
      // 1. Flags are OR-ed: if either list flagged it true, keep it true
      if (flagOverrides.isPopular || rawProd.isPopular) existing.isPopular = true;
      if (flagOverrides.isHomeEssential || rawProd.isHomeEssential) existing.isHomeEssential = true;
      if (flagOverrides.isDailyCare || rawProd.isDailyCare) existing.isDailyCare = true;
      if (flagOverrides.isFrozen || rawProd.isFrozen) existing.isFrozen = true;

      // 2. Non-empty field resolution: better/non-empty data wins
      if (rawProd.name && !existing.name) existing.name = rawProd.name;
      if (rawProd.brand && rawProd.brand !== "Local" && (!existing.brand || existing.brand === "Local")) {
        existing.brand = rawProd.brand;
      }
      if ((Number(rawProd.price) || 0) > 0 && !existing.price) {
        existing.price = Number(rawProd.price);
      }
      if ((Number(rawProd.oldPrice) || Number(rawProd.mrp) || 0) > 0 && !existing.mrp) {
        existing.mrp = Number(rawProd.oldPrice) || Number(rawProd.mrp);
      }
      if (rawProd.unit && (!existing.unit || existing.unit === "1 unit")) {
        existing.unit = rawProd.unit;
      }
      if (rawProd.description && !existing.description) {
        existing.description = rawProd.description;
      }
      const resolvedImage = rawProd.image || rawProd.primaryImageUrl;
      if (resolvedImage && !existing.primaryImageUrl) {
        existing.primaryImageUrl = resolvedImage;
        existing.galleryImageUrls = [resolvedImage];
      }
      if (rawProd.rating && (!existing.rating || existing.rating === 4.8)) {
        existing.rating = Number(rawProd.rating);
      }
      const revCount = parseInt(String(rawProd.ratingCount || rawProd.reviewCount || "0").replace(/[^0-9]/g, ""));
      if (revCount > existing.reviewCount) {
        existing.reviewCount = revCount;
      }
      if (!existing.categorySlug && (rawProd.categorySlug || rawProd.categoryKey || rawProd.section)) {
        existing.categorySlug = rawProd.categorySlug || rawProd.categoryKey || rawProd.section || null;
      }
      if (!existing.subcategory && rawProd.subcategory) {
        existing.subcategory = rawProd.subcategory;
      }
      const override = overridesMap[slug];
      if (override) {
        if (!existing.tagline && override.tagline) existing.tagline = override.tagline;
        if (!existing.boughtThisWeekText && override.boughtThisWeek) existing.boughtThisWeekText = override.boughtThisWeek;
        if (!existing.highlights && override.highlights) existing.highlights = override.highlights;
        if (!existing.info && override.info) existing.info = override.info;
        if (!existing.packSizes && override.packSizes) existing.packSizes = override.packSizes;
      }
    }
  }

  // A. Ingest specialized lists with their guaranteed flags
  for (const p of popularRightNow as RawSeedProduct[]) addOrMergeProduct(p, { isPopular: true });
  for (const p of POPULAR_PRODUCTS as RawSeedProduct[]) addOrMergeProduct(p, { isPopular: true });

  for (const p of homeEssentials as RawSeedProduct[]) addOrMergeProduct(p, { isHomeEssential: true });
  for (const p of HOME_ESSENTIALS_PRODUCTS as RawSeedProduct[]) addOrMergeProduct(p, { isHomeEssential: true });

  for (const p of dailyCare as RawSeedProduct[]) addOrMergeProduct(p, { isDailyCare: true });
  for (const p of DAILY_CARE_PRODUCTS as RawSeedProduct[]) addOrMergeProduct(p, { isDailyCare: true });

  for (const p of frozenFood as RawSeedProduct[]) addOrMergeProduct(p, { isFrozen: true });
  for (const p of CHILL_FROZEN_PRODUCTS as RawSeedProduct[]) addOrMergeProduct(p, { isFrozen: true });

  // B. Ingest Category Pages products
  let catProductCount = 0;
  for (const [catSlug, catData] of Object.entries(categoryPagesMap)) {
    for (const p of (catData.products || [])) {
      catProductCount++;
      addOrMergeProduct({ ...p, categorySlug: p.categorySlug || catSlug });
    }
  }

  // C. Ingest Stores products & collect per-product store ownership candidates
  let storeProductCount = 0;
  const storesByProductSlug = new Map<string, string[]>();
  for (const s of stores) {
    for (const sec of (s.sections || [])) {
      for (const p of (sec.products || []) as RawSeedProduct[]) {
        if (p) {
          storeProductCount++;
          addOrMergeProduct(p);
          const pSlug = p.slug || toSlug(p.name);
          if (pSlug && s.slug) {
            if (!storesByProductSlug.has(pSlug)) {
              storesByProductSlug.set(pSlug, []);
            }
            const arr = storesByProductSlug.get(pSlug)!;
            if (!arr.includes(s.slug)) {
              arr.push(s.slug);
            }
          }
        }
      }
    }
  }

  // D. Upsert merged products into the database (distribute primary storeId across owning stores)
  let seededProductCount = 0;
  let productIdx = 0;
  for (const prod of mergedProducts.values()) {
    // Resolve category id
    let categoryId: string | null = null;
    if (prod.categorySlug && categoryMap.has(prod.categorySlug)) {
      categoryId = categoryMap.get(prod.categorySlug) ?? null;
    } else if (categoryMap.has("grocery")) {
      categoryId = categoryMap.get("grocery") ?? null;
    }

    const candidateStoreSlugs = storesByProductSlug.get(prod.slug) || [];
    const chosenStoreSlug =
      candidateStoreSlugs.length > 0
        ? candidateStoreSlugs[productIdx % candidateStoreSlugs.length]
        : null;
    const assignedStoreId =
      (chosenStoreSlug && storeMap.get(chosenStoreSlug)) || defaultStoreId;
    productIdx++;

    const updateData: Prisma.WebsiteProductUncheckedUpdateInput = {
      name: prod.name,
      brand: prod.brand,
      price: prod.price,
      mrp: prod.mrp,
      unit: prod.unit,
      description: prod.description,
      rating: prod.rating,
      reviewCount: prod.reviewCount,
      inStock: prod.inStock,
      countInStock: 50,
      primaryImageUrl: prod.primaryImageUrl,
      galleryImageUrls: prod.galleryImageUrls,
      categoryId,
      storeId: assignedStoreId,
      tagline: prod.tagline || null,
      boughtThisWeekText: prod.boughtThisWeekText || null,
      highlights: (prod.highlights || null) as Prisma.InputJsonValue,
      info: (prod.info || null) as Prisma.InputJsonValue,
      packSizes: (prod.packSizes || null) as Prisma.InputJsonValue,
      subcategory: prod.subcategory || null,
      isActive: true,
    };

    // Update rule: never overwrite true flags with false
    if (prod.isPopular) updateData.isPopular = true;
    if (prod.isHomeEssential) updateData.isHomeEssential = true;
    if (prod.isDailyCare) updateData.isDailyCare = true;
    if (prod.isFrozen) updateData.isFrozen = true;

    await prisma.websiteProduct.upsert({
      where: { slug: prod.slug },
      update: updateData,
      create: {
        slug: prod.slug,
        name: prod.name,
        brand: prod.brand,
        price: prod.price,
        mrp: prod.mrp,
        unit: prod.unit,
        description: prod.description,
        rating: prod.rating,
        reviewCount: prod.reviewCount,
        inStock: prod.inStock,
        countInStock: 50,
        primaryImageUrl: prod.primaryImageUrl,
        galleryImageUrls: prod.galleryImageUrls,
        categoryId,
        storeId: assignedStoreId,
        tagline: prod.tagline || null,
        boughtThisWeekText: prod.boughtThisWeekText || null,
        highlights: (prod.highlights || null) as Prisma.InputJsonValue,
        info: (prod.info || null) as Prisma.InputJsonValue,
        packSizes: (prod.packSizes || null) as Prisma.InputJsonValue,
        subcategory: prod.subcategory || null,
        isPopular: prod.isPopular,
        isHomeEssential: prod.isHomeEssential,
        isDailyCare: prod.isDailyCare,
        isFrozen: prod.isFrozen,
        isActive: true,
      },
    });
    seededProductCount++;
  }
  console.log(`✓ Upserted ${seededProductCount} unique products.`);

  // 4. Seed Store-Product Many-to-Many Links
  console.log("Linking products to stores (StoreProduct)...");
  const allDbProducts = await prisma.websiteProduct.findMany({
    select: { id: true, slug: true },
  });
  const productSlugToId = new Map<string, string>(allDbProducts.map((p) => [p.slug, p.id]));

  const storeProductSummary: Record<string, number> = {};

  for (const st of stores) {
    const storeId = storeMap.get(st.slug);
    if (!storeId) {
      console.warn(`[StoreProduct] Warning: Store '${st.slug}' not found in database.`);
      continue;
    }

    const storeProductSlugs = new Set<string>();
    for (const sec of (st.sections || [])) {
      for (const p of (sec.products || []) as RawSeedProduct[]) {
        if (p) {
          const slug = p.slug || toSlug(p.name);
          if (slug) storeProductSlugs.add(slug);
        }
      }
    }

    const storeProductRows: Array<{ storeId: string; productId: string }> = [];
    for (const slug of storeProductSlugs) {
      const productId = productSlugToId.get(slug);
      if (!productId) {
        console.warn(`[StoreProduct] Warning: Product slug '${slug}' in store '${st.slug}' not found in products table.`);
        continue;
      }
      storeProductRows.push({
        storeId,
        productId,
      });
    }

    if (storeProductRows.length > 0) {
      await prisma.websiteStoreProduct.createMany({
        data: storeProductRows,
        skipDuplicates: true,
      });
    }

    storeProductSummary[st.slug] = storeProductRows.length;
  }

  console.log("\n================ Store Products Link Summary ================");
  for (const [storeSlug, count] of Object.entries(storeProductSummary)) {
    console.log(`  - ${storeSlug}: ${count} products linked`);
  }
  console.log("=============================================================\n");

  // 5. Seed Banners
  console.log("Seeding banners...");
  let bannerCount = 0;
  for (let i = 0; i < homeBanners.length; i++) {
    const b = homeBanners[i] as {
      type?: string;
      titleLines?: string[];
      subtitleLines?: string[];
      image?: string;
      ctaTo?: string;
      ctaLabel?: string;
    };
    if (b.type === "promo") {
      const existing = await prisma.websiteBanner.findFirst({
        where: { placement: "home_hero", title: (b.titleLines || []).join(" ") },
      });

      const title = (b.titleLines || []).join(" ") || "Special Promo";
      const subtitle = (b.subtitleLines || []).join(" ");

      if (existing) {
        await prisma.websiteBanner.update({
          where: { id: existing.id },
          data: {
            subtitle,
            imageUrl: b.image || null,
            targetUrl: b.ctaTo || "/category/grocery",
            displayOrder: i + 1,
            isActive: true,
          },
        });
      } else {
        await prisma.websiteBanner.create({
          data: {
            placement: "home_hero",
            title,
            subtitle,
            tag: b.ctaLabel || "Shop Now",
            imageUrl: b.image || null,
            targetUrl: b.ctaTo || "/category/grocery",
            displayOrder: i + 1,
            isActive: true,
          },
        });
      }
      bannerCount++;
    }
  }
  console.log(`✓ Seeded ${bannerCount} banners.`);

  // 5. Seed Offers
  console.log("Seeding payment offers...");
  let offerCount = 0;
  const allOffers = [
    ...bankOffers.map((o) => ({ ...o, type: "BANK" as const })),
    ...walletOffers.map((o) => ({ ...o, type: "WALLET" as const })),
  ];

  for (const off of allOffers as Array<{
    type: string;
    code: string;
    name: string;
    headline: string;
    details?: string[];
    minOrder?: number | null;
    validUntil?: string | null;
  }>) {
    const existing = await prisma.websiteOffer.findFirst({
      where: { code: off.code },
    });

    const cleanDetails = (off.details || []).map((d) =>
      typeof d === "string" ? d.replace(/â‚¹/g, "₹") : d
    );
    const description = cleanDetails.join(" • ");
    const minOrder = off.minOrder != null ? off.minOrder : null;
    const validUntil = off.validUntil ? new Date(off.validUntil) : null;

    if (existing) {
      await prisma.websiteOffer.update({
        where: { id: existing.id },
        data: {
          type: off.type,
          partnerName: off.name,
          title: off.headline,
          discountText: off.headline,
          minOrder,
          description,
          details: cleanDetails,
          validUntil,
          isActive: true,
        },
      });
    } else {
      await prisma.websiteOffer.create({
        data: {
          type: off.type,
          partnerName: off.name,
          code: off.code,
          title: off.headline,
          discountText: off.headline,
          minOrder,
          description,
          details: cleanDetails,
          validUntil,
          isActive: true,
        },
      });
    }
    offerCount++;
  }
  console.log(`✓ Seeded ${offerCount} payment offers.`);

  // 6. Seed Test & Promotional Coupons
  if (prisma.websiteCoupon) {
    console.log("Seeding coupons...");
    const sampleCoupons: Array<{
      code: string;
      description: string;
      discountType: string;
      discountValue: number;
      minOrderValue: number;
      maxDiscount?: number | null;
      expiresAt?: Date | null;
      perUserLimit: number;
      isActive: boolean;
    }> = [
      {
        code: "WELCOME10",
        description: "10% off on your order up to ₹100",
        discountType: "PERCENT",
        discountValue: 10,
        minOrderValue: 0,
        maxDiscount: 100,
        perUserLimit: 1,
        isActive: true,
      },
      {
        code: "FLAT50",
        description: "Flat ₹50 off on orders above ₹499",
        discountType: "FLAT",
        discountValue: 50,
        minOrderValue: 499,
        maxDiscount: null,
        perUserLimit: 2,
        isActive: true,
      },
      {
        code: "EXPIRED20",
        description: "Expired 20% discount voucher",
        discountType: "PERCENT",
        discountValue: 20,
        minOrderValue: 100,
        maxDiscount: 200,
        expiresAt: new Date("2024-01-01T00:00:00.000Z"),
        perUserLimit: 1,
        isActive: true,
      },
      {
        code: "INACTIVE100",
        description: "Inactive promotional discount voucher",
        discountType: "FLAT",
        discountValue: 100,
        minOrderValue: 200,
        perUserLimit: 1,
        isActive: false,
      },
      {
        code: "FREEDEL",
        description: "Free delivery discount (waives standard delivery charge)",
        discountType: "FLAT",
        discountValue: 39,
        minOrderValue: 199,
        perUserLimit: 5,
        isActive: true,
      },
      {
        code: "ONCEONLY",
        description: "One-time customer reward coupon",
        discountType: "FLAT",
        discountValue: 25,
        minOrderValue: 50,
        perUserLimit: 1,
        isActive: true,
      },
    ];

    let couponCount = 0;
    for (const c of sampleCoupons) {
      await prisma.websiteCoupon.upsert({
        where: { code: c.code },
        update: {
          description: c.description,
          discountType: c.discountType,
          discountValue: c.discountValue,
          minOrderValue: c.minOrderValue,
          maxDiscount: c.maxDiscount,
          expiresAt: c.expiresAt || null,
          perUserLimit: c.perUserLimit,
          isActive: c.isActive,
        },
        create: {
          code: c.code,
          description: c.description,
          discountType: c.discountType,
          discountValue: c.discountValue,
          minOrderValue: c.minOrderValue,
          maxDiscount: c.maxDiscount,
          expiresAt: c.expiresAt || null,
          perUserLimit: c.perUserLimit,
          isActive: c.isActive,
        },
      });
      couponCount++;
    }
    console.log(`✓ Seeded ${couponCount} promotional coupons.`);
  }

  // 7. Seed Blog Posts
  if (prisma.websiteBlogPost) {
    console.log("Seeding blog posts...");
    let blogCount = 0;
    for (const post of BLOG_POSTS) {
      await prisma.websiteBlogPost.upsert({
        where: { slug: post.slug },
        update: {
          title: post.title,
          excerpt: post.excerpt,
          content: post.content,
          coverImageUrl: post.coverImageUrl,
          category: post.category,
          authorName: post.authorName,
          authorRole: post.authorRole,
          readTimeMinutes: post.readTimeMinutes,
          tags: post.tags,
          isFeatured: post.isFeatured,
          isPublished: post.isPublished,
          publishedAt: new Date(post.publishedAt),
        },
        create: {
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt,
          content: post.content,
          coverImageUrl: post.coverImageUrl,
          category: post.category,
          authorName: post.authorName,
          authorRole: post.authorRole,
          readTimeMinutes: post.readTimeMinutes,
          tags: post.tags,
          isFeatured: post.isFeatured,
          isPublished: post.isPublished,
          publishedAt: new Date(post.publishedAt),
        },
      });
      blogCount++;
    }
    console.log(`✓ Seeded ${blogCount} blog posts.`);
  }

  // Summary calculation
  let popularCount = 0;
  let homeEssentialCount = 0;
  let dailyCareCount = 0;
  let frozenCount = 0;

  for (const p of mergedProducts.values()) {
    if (p.isPopular) popularCount++;
    if (p.isHomeEssential) homeEssentialCount++;
    if (p.isDailyCare) dailyCareCount++;
    if (p.isFrozen) frozenCount++;
  }

  console.log("\n================ Product Seeding Summary ================");
  console.log("Source Lists Count:");
  console.log(`  - popularProducts.js (POPULAR_PRODUCTS): ${POPULAR_PRODUCTS.length}`);
  console.log(`  - homeProductsData.js (popularRightNow): ${popularRightNow.length}`);
  console.log(`  - homeEssentialsProducts.js (HOME_ESSENTIALS_PRODUCTS): ${HOME_ESSENTIALS_PRODUCTS.length}`);
  console.log(`  - homeProductsData.js (homeEssentials): ${homeEssentials.length}`);
  console.log(`  - dailyCareProducts.js (DAILY_CARE_PRODUCTS): ${DAILY_CARE_PRODUCTS.length}`);
  console.log(`  - homeProductsData.js (dailyCare): ${dailyCare.length}`);
  console.log(`  - chillFrozenProducts.js (CHILL_FROZEN_PRODUCTS): ${CHILL_FROZEN_PRODUCTS.length}`);
  console.log(`  - homeProductsData.js (frozenFood): ${frozenFood.length}`);
  console.log(`  - categoryPages (${Object.keys(categoryPagesMap).length} categories): ${catProductCount}`);
  console.log(`  - stores (${stores.length} stores): ${storeProductCount}`);
  console.log("---------------------------------------------------------");
  console.log(`Unique Slugs Merged: ${mergedProducts.size}`);
  console.log("Database Flags Total (sent to database):");
  console.log(`  - is_popular: ${popularCount}`);
  console.log(`  - is_home_essential: ${homeEssentialCount}`);
  console.log(`  - is_daily_care: ${dailyCareCount}`);
  console.log(`  - is_frozen: ${frozenCount}`);
  console.log("=========================================================\n");

  console.log("✅ Customer database seeding completed successfully!");
}

