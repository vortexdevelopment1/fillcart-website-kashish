import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useParams, useSearchParams, Navigate, Link } from "react-router-dom";
import {
  SlidersHorizontal,
  X,
  ArrowRight,
  ShoppingBag,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Check,
  Home,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import ListingProductCard from "../../components/common/ListingProductCard.jsx";
import CategoryHeroBanner from "../../components/common/CategoryHeroBanner.jsx";
import { DEFAULT_HERO_IMAGE, DEFAULT_PRODUCT_IMAGE } from "../../lib/config/images.js";
import catalogService from "../../services/catalogService.js";
import ErrorState from "../../components/common/ui/ErrorState.jsx";

function mapSortOptionToApi(sortBy) {
  switch (sortBy) {
    case "Price: Low to High":
      return "price_asc";
    case "Price: High to Low":
      return "price_desc";
    case "Discount":
      return "discount";
    case "Popularity":
    default:
      return "popular";
  }
}

/** Helper to convert string to slug */
function toSlug(name) {
  return (name || "")
    .toLowerCase()
    .replace(/&/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

/** Reusable custom checkbox for sidebar filters matching exact Figma specs */
function SidebarCheckbox({ checked, onChange, label, count, id }) {
  return (
    <label
      htmlFor={id}
      style={{
        width: "100%",
        minWidth: 0,
        height: "20px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        cursor: "pointer",
        userSelect: "none",
        boxSizing: "border-box",
      }}
      className="group"
    >
      <div
        style={{
          position: "relative",
          width: "18px",
          height: "18px",
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onChange}
          className="peer sr-only"
        />
        <div
          style={{
            width: "18px",
            height: "18px",
            borderRadius: "4px",
            border: checked ? "1.5px solid #F59E0B" : "1.5px solid #D1D5DB",
            backgroundColor: checked ? "#F59E0B" : "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "all 0.15s ease",
          }}
          className="peer-focus-visible:ring-2 peer-focus-visible:ring-[#FBBF24] peer-focus-visible:ring-offset-2 group-hover:border-[#9CA3AF]"
        >
          {checked && (
            <svg
              style={{ width: "11px", height: "11px", strokeWidth: 2.5 }}
              className="text-white fill-none stroke-current"
              viewBox="0 0 12 12"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="2.5 6 4.8 8.5 9.5 3.5" />
            </svg>
          )}
        </div>
      </div>
      <span
        style={{
          fontFamily: "var(--font-inter, 'Inter', sans-serif)",
          fontWeight: 500,
          fontSize: "14px",
          lineHeight: "20px",
          color: "#374151",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          minWidth: 0,
          flex: 1,
        }}
      >
        {label}
        {count !== undefined && ` (${count})`}
      </span>
    </label>
  );
}

/** Group Label matching exact Figma specification: width 100%, height 16px in 22px wrapper */
function SidebarGroupLabel({ title }) {
  return (
    <div
      style={{
        width: "100%",
        height: "22px",
        paddingBottom: "6px",
        display: "flex",
        alignItems: "flex-start",
        boxSizing: "border-box",
      }}
    >
      <span
        style={{
          width: "100%",
          height: "16px",
          fontFamily: "var(--font-inter, 'Inter', sans-serif)",
          fontWeight: 700,
          fontSize: "12px",
          lineHeight: "16px",
          letterSpacing: "0.6px",
          textTransform: "uppercase",
          color: "#1F2937",
          display: "block",
        }}
      >
        {title}
      </span>
    </div>
  );
}

export default function CategoryListingPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const productsSectionRef = useRef(null);

  const rawKey = (slug || searchParams.get("cat") || "grocery").toLowerCase();

  const [categoryData, setCategoryData] = useState(null);
  const [loadedCategoryKey, setLoadedCategoryKey] = useState(null);
  const [loadingCategory, setLoadingCategory] = useState(true);
  const [categoryError, setCategoryError] = useState(null);

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState(null);

  // Filter States
  const [selectedSubcategory, setSelectedSubcategory] = useState(null);
  const [maxPrice, setMaxPrice] = useState(1000);
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [selectedDiscounts, setSelectedDiscounts] = useState([]);
  const [availabilityState, setAvailabilityState] = useState({
    inStock: true,
    outOfStock: false,
  });
  const [sortBy, setSortBy] = useState("Popularity");
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const SORT_OPTIONS = [
    { value: "Popularity", label: "Popularity" },
    { value: "Price: Low to High", label: "Price low to high" },
    { value: "Price: High to Low", label: "Price high to low" },
    { value: "Discount", label: "Discount" },
  ];

  const fetchCategory = useCallback(async () => {
    setLoadingCategory(true);
    setCategoryError(null);
    try {
      const data = await catalogService.getCategory(rawKey);
      const subcats = [
        `All ${data.name || "Groceries"}`,
        ...(data.subcategories || []).map((s) => (typeof s === "string" ? s : s.name)),
      ];
      setCategoryData(data);
      setSelectedSubcategory(subcats[0]);
      setMaxPrice(data.priceRange?.max || 1000);
      setLoadedCategoryKey(rawKey);
    } catch (err) {
      console.error("Error fetching category:", err);
      setCategoryError(err?.message || "Failed to load category.");
    } finally {
      setLoadingCategory(false);
    }
  }, [rawKey]);

  useEffect(() => {
    fetchCategory();
  }, [fetchCategory]);

  const subcategoryParam =
    !selectedSubcategory || selectedSubcategory.toLowerCase().startsWith("all")
      ? undefined
      : selectedSubcategory;
  const brandParam = selectedBrands.length > 0 ? selectedBrands.join(",") : undefined;
  const sortParam = mapSortOptionToApi(sortBy);
  const inStockParam =
    availabilityState.inStock && !availabilityState.outOfStock
      ? true
      : !availabilityState.inStock && availabilityState.outOfStock
      ? false
      : undefined;

  const fetchProducts = useCallback(async () => {
    if (loadedCategoryKey !== rawKey) return;
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const res = await catalogService.getProducts({
        category: rawKey,
        subcategory: subcategoryParam,
        brand: brandParam,
        minPrice: 0,
        maxPrice,
        sort: sortParam,
        inStock: inStockParam,
        limit: 50,
      });
      setProducts(res.items || []);
    } catch (err) {
      console.error("Error fetching category products:", err);
      setProductsError(err?.message || "Failed to load products.");
    } finally {
      setLoadingProducts(false);
    }
  }, [loadedCategoryKey, rawKey, subcategoryParam, brandParam, maxPrice, sortParam, inStockParam]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const currentCategory = useMemo(() => {
    if (!categoryData) {
      return {
        name: rawKey.charAt(0).toUpperCase() + rawKey.slice(1),
        hero: {
          title: "Groceries for Your Daily Needs",
          subtitle: "Fresh fruits & vegetables, dairy, snacks, staples and more.",
          image: "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/banners/category-hero.svg",
        },
        subcategories: ["All Products"],
        brands: [],
        priceRange: { min: 0, max: 1000 },
        products: [],
      };
    }
    const subcategories = [
      `All ${categoryData.name || "Groceries"}`,
      ...(categoryData.subcategories || []).map((s) => (typeof s === "string" ? s : s.name)),
    ];
    return {
      ...categoryData,
      subcategories,
      products,
    };
  }, [categoryData, rawKey, products]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
        setSortDropdownOpen(false);
      }
    };
    if (sortDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside, { passive: true });
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [sortDropdownOpen]);

  // When category changes (slug), scroll to top and reset all filters
  useEffect(() => {
    window.scrollTo(0, 0);
    setLoadedCategoryKey(null);
    setSelectedSubcategory(null);
    setMaxPrice(1000);
    setSelectedBrands([]);
    setShowAllBrands(false);
    setSelectedDiscounts([]);
    setAvailabilityState({
      inStock: true,
      outOfStock: false,
    });
    setSortBy("Popularity");
  }, [rawKey]);

  // Close mobile drawer on Escape and prevent body scrolling
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && mobileFilterOpen) {
        setMobileFilterOpen(false);
      }
    };
    if (mobileFilterOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileFilterOpen]);

  // Toggle brand checkbox
  const handleBrandToggle = (brandName) => {
    setSelectedBrands((prev) =>
      prev.includes(brandName)
        ? prev.filter((b) => b !== brandName)
        : [...prev, brandName]
    );
  };

  // Toggle discount checkbox
  const handleDiscountToggle = (label) => {
    setSelectedDiscounts((prev) =>
      prev.includes(label)
        ? prev.filter((d) => d !== label)
        : [...prev, label]
    );
  };

  // Clear all filters: restores default state
  const handleClearAll = () => {
    setMaxPrice(currentCategory.priceRange?.max || 1000);
    setSelectedBrands([]);
    setSelectedDiscounts([]);
    setAvailabilityState({
      inStock: true,
      outOfStock: false,
    });
    setSelectedSubcategory(currentCategory.subcategories[0]);
    setSortBy("Popularity");
  };

  // Scroll to products
  const handleShopNowClick = () => {
    if (productsSectionRef.current) {
      productsSectionRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Filtered and Sorted products
  const filteredProducts = useMemo(() => {
    let result = [...(currentCategory.products || [])];

    // 1. Subcategory filter
    const isAll =
      !selectedSubcategory ||
      selectedSubcategory === currentCategory.subcategories[0];
    if (!isAll) {
      if (currentCategory.slug === "offers") {
        result = result.filter(
          (p) =>
            p.sourceCategory?.toLowerCase() === selectedSubcategory.toLowerCase()
        );
      } else {
        result = result.filter(
          (p) =>
            p.subcategory?.toLowerCase() === selectedSubcategory.toLowerCase()
        );
      }
    }

    // 2. Price filter
    result = result.filter((p) => Number(p.price) <= Number(maxPrice));

    // 3. Brand filter
    if (selectedBrands.length > 0) {
      result = result.filter((p) => selectedBrands.includes(p.brand));
    }

    // 4. Discount filter
    if (selectedDiscounts.length > 0) {
      result = result.filter((p) => {
        return selectedDiscounts.some((discLabel) => {
          if (discLabel.includes("10%")) return (p.discountPercent || 0) >= 10;
          if (discLabel.includes("15%")) return (p.discountPercent || 0) >= 15;
          if (discLabel.includes("20%")) return (p.discountPercent || 0) >= 20;
          if (discLabel.includes("Buy 1")) return (p.discountPercent || 0) >= 15;
          return true;
        });
      });
    }

    // 5. Availability filter
    if (availabilityState.inStock && !availabilityState.outOfStock) {
      result = result.filter((p) => p.inStock === true);
    } else if (!availabilityState.inStock && availabilityState.outOfStock) {
      result = result.filter((p) => p.inStock === false);
    }

    // 6. Sorting
    switch (sortBy) {
      case "Price: Low to High":
        result.sort((a, b) => a.price - b.price);
        break;
      case "Price: High to Low":
        result.sort((a, b) => b.price - a.price);
        break;
      case "Discount":
        result.sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));
        break;
      case "Popularity":
      default:
        // maintain default category ordering
        break;
    }

    return result;
  }, [
    currentCategory,
    selectedSubcategory,
    maxPrice,
    selectedBrands,
    selectedDiscounts,
    availabilityState,
    sortBy,
  ]);

  // Dynamic Brand List & Counts (Computed directly from currentCategory.products)
  const validBrands = useMemo(() => {
    const prods = currentCategory.products || [];
    const countsMap = {};
    prods.forEach((p) => {
      if (p.brand) {
        countsMap[p.brand] = (countsMap[p.brand] || 0) + 1;
      }
    });

    const preferredOrder = [
      "boAt", "Mi", "Realme", "Philips", "Local",
      "Amul", "Aashirvaad", "Fortune", "Tata Sampann", "Saffola",
      "Mother Dairy", "Nestlé", "Epigamia",
      "Classmate", "Camlin", "Cello", "Faber-Castell",
      "Nivea", "Dove", "Himalaya", "Mamaearth"
    ];

    const list = Object.entries(countsMap)
      .filter(([_, count]) => count > 0)
      .map(([name, count]) => ({ name, count }));

    list.sort((a, b) => {
      const idxA = preferredOrder.indexOf(a.name);
      const idxB = preferredOrder.indexOf(b.name);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return b.count - a.count || a.name.localeCompare(b.name);
    });

    return list;
  }, [currentCategory]);

  const displayedBrands = useMemo(() => {
    return showAllBrands ? validBrands : validBrands.slice(0, 5);
  }, [validBrands, showAllBrands]);

  // Dynamic Discount Filters & Counts (Computed directly from currentCategory.products)
  const computedDiscountFilters = useMemo(() => {
    const prods = currentCategory.products || [];
    const defs = [
      { label: "10% and above", count: prods.filter((p) => (p.discountPercent || 0) >= 10).length },
      { label: "15% and above", count: prods.filter((p) => (p.discountPercent || 0) >= 15).length },
      { label: "20% and above", count: prods.filter((p) => (p.discountPercent || 0) >= 20).length },
      { label: "Buy 1 Get 1", count: prods.filter((p) => (p.discountPercent || 0) >= 25).length },
    ];
    return defs.filter((d) => d.count > 0);
  }, [currentCategory]);

  // Dynamic Availability & Counts (Computed directly from currentCategory.products)
  const computedAvailability = useMemo(() => {
    const prods = currentCategory.products || [];
    const inStockCount = prods.filter((p) => p.inStock === true).length;
    const outOfStockCount = prods.filter((p) => p.inStock === false).length;
    const list = [];
    if (inStockCount > 0) {
      list.push({ label: "In Stock", inStock: true, count: inStockCount });
    }
    if (outOfStockCount > 0) {
      list.push({ label: "Out of Stock", inStock: false, count: outOfStockCount });
    }
    return list;
  }, [currentCategory]);

  const heroData = currentCategory.hero || {};

  if (loadingCategory) {
    return (
      <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
        <Navbar />
        <main className="grow max-w-[1216px] w-full mx-auto px-4 sm:px-6 xl:px-0 py-6 animate-pulse space-y-6">
          <div className="w-full h-[220px] bg-[#F4F5F8] rounded-[32px]" />
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[400px]">
            <div className="h-full bg-[#F4F5F8] rounded-[24px]" />
            <div className="lg:col-span-3 h-full bg-[#F4F5F8] rounded-[24px]" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (categoryError) {
    return (
      <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
        <Navbar />
        <main className="grow flex items-center justify-center py-20 px-4">
          <ErrorState
            title="Failed to load category"
            message={categoryError}
            onRetry={fetchCategory}
          />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
      <Navbar />

      <main className="grow">
        <div className="max-w-[1216px] mx-auto px-4 sm:px-6 xl:px-0 pt-4 pb-8">
          {/* 1. Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12px] text-[#667085] mb-4"
          >
            <Link
              to="/"
              className="inline-flex items-center gap-1 hover:text-[#101828] transition-colors"
            >
              <Home size={13} className="text-[#98A2B3]" />
              <span>Home</span>
            </Link>
            <ChevronRight size={13} className="text-[#98A2B3]" />
            <span className="font-semibold text-[#101828]">
              {currentCategory.title || currentCategory.name}
            </span>
          </nav>

          {/* 2. Hero Banner (Reusable CategoryHeroBanner) */}
          <CategoryHeroBanner
            hero={heroData}
            onCtaClick={handleShopNowClick}
          />

          {/* 3. Below Hero: 2 Columns (LEFT sidebar 286px sticky, RIGHT product area 918px, column-gap 12px) */}
          <div
            ref={productsSectionRef}
            style={{
              maxWidth: "1216px",
              width: "100%",
              marginTop: "24px",
              columnGap: "12px",
              alignItems: "start",
            }}
            className="mx-auto flex flex-col lg:grid lg:grid-cols-[286px_minmax(0,1fr)] xl:grid-cols-[286px_918px] lg:items-start"
          >
            {/* Mobile Filter Trigger Button (< 1024px) */}
            <div className="w-full lg:hidden flex items-center justify-between pb-3 mb-2 border-b border-[#E7E8E5]">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E7E8E5] bg-white font-bold text-xs text-[#101828] shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F5B800] hover:bg-[#F9FAFB] active:scale-95 transition-all"
                aria-label="Open Filters and Categories"
              >
                <SlidersHorizontal size={14} className="text-[#101828]" />
                <span>Filters & Categories</span>
              </button>
              <span className="text-[12px] font-medium text-[#667085]">
                {filteredProducts.length} of {currentCategory.totalProducts || currentCategory.products.length} Products
              </span>
            </div>

            {/* LEFT SIDEBAR (Desktop 286px, sticky & internally scrollable like StoreDetailPage) */}
            <aside
              id="category-left-sidebar"
              style={{
                width: "286px",
                minWidth: "286px",
                maxWidth: "286px",
                padding: "12px",
                borderRadius: "16px",
                backgroundColor: "#FFFFFF",
                boxShadow: "0 0 4px 0 rgba(0,0,0,0.25), 0 0 2px 0 rgba(0,0,0,0.1)",
                position: "sticky",
                top: "122px",
                alignSelf: "start",
                height: "fit-content",
                maxHeight: "calc(100dvh - 138px)",
                overflowY: "auto",
                zIndex: 1,
                boxSizing: "border-box",
                fontFamily: "var(--font-inter, 'Inter', sans-serif)",
              }}
              className="max-lg:hidden! hidden lg:flex lg:flex-col select-none shrink-0 sidebar-inner-scroll"
            >
              {/* Inner Container (holds Categories card and Filters card with 24px gap) */}
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: "24px",
                  boxSizing: "border-box",
                }}
              >
                {/* CARD 1: SUBCATEGORIES */}
                <div
                  style={{
                    width: "100%",
                    minWidth: 0,
                    boxSizing: "border-box",
                    padding: "20px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #F3F4F6",
                    boxShadow: "0px 1px 3px 0px rgba(0,0,0,0.05)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <h2
                    style={{
                      fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                      fontWeight: 700,
                      fontSize: "20px",
                      lineHeight: "28px",
                      color: "#111827",
                      margin: 0,
                    }}
                  >
                    Categories
                  </h2>
                  <nav
                    aria-label="Subcategories"
                    style={{ display: "flex", flexDirection: "column", width: "100%" }}
                  >
                    {currentCategory.subcategories.map((subcat) => {
                      const isActive = selectedSubcategory === subcat;
                      return (
                        <button
                          key={subcat}
                          type="button"
                          onClick={() => setSelectedSubcategory(subcat)}
                          aria-current={isActive ? "true" : undefined}
                          style={{
                            fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                            fontWeight: isActive ? 700 : 500,
                            fontSize: "14px",
                            lineHeight: "20px",
                            color: isActive ? "#C2410C" : "#4B5563",
                            backgroundColor: isActive ? "#FFF7ED" : "transparent",
                            padding: "10px 16px",
                            borderRadius: "10px",
                            textAlign: "left",
                            width: "100%",
                            height: "40px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-start",
                            border: "none",
                            cursor: "pointer",
                            transition: "background-color 0.15s ease",
                          }}
                          className={!isActive ? "hover:bg-[#F9FAFB]" : ""}
                        >
                          {subcat}
                        </button>
                      );
                    })}
                  </nav>
                </div>

                {/* CARD 2: FILTERS */}
                <div
                  style={{
                    width: "100%",
                    minWidth: 0,
                    boxSizing: "border-box",
                    padding: "20px",
                    borderRadius: "12px",
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #F3F4F6",
                    boxShadow: "0px 1px 3px 0px rgba(0,0,0,0.05)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "24px",
                  }}
                >
                  {/* Header */}
                  <div
                    style={{
                      width: "100%",
                      height: "33px",
                      paddingBottom: "8px",
                      borderBottom: "1px solid #F3F4F6",
                      display: "flex",
                      alignItems: "center",
                      boxSizing: "border-box",
                    }}
                  >
                    <h2
                      style={{
                        fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        fontWeight: 700,
                        fontSize: "16px",
                        lineHeight: "24px",
                        letterSpacing: "0px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      Filters
                    </h2>
                  </div>

                  {/* PRICE RANGE */}
                  <div
                    style={{
                      width: "100%",
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                      boxSizing: "border-box",
                    }}
                  >
                    <SidebarGroupLabel title="PRICE RANGE" />
                    <div style={{ width: "100%", height: "18px", display: "flex", alignItems: "center" }}>
                      <input
                        type="range"
                        min={currentCategory.priceRange?.min || 0}
                        max={currentCategory.priceRange?.max || 1000}
                        step={10}
                        value={maxPrice}
                        onChange={(e) => setMaxPrice(Number(e.target.value))}
                        className="category-range-slider w-full"
                        aria-label="Filter products by maximum price"
                      />
                    </div>
                    <div
                      style={{
                        width: "100%",
                        height: "16px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        fontWeight: 700,
                        fontSize: "12px",
                        lineHeight: "16px",
                        color: "#1F2937",
                        boxSizing: "border-box",
                      }}
                    >
                      <span>₹0</span>
                      <span>₹{Number(maxPrice).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* BRAND (Hidden if category has no brands with >0 products) */}
                  {displayedBrands.length > 0 && (
                    <div
                      style={{
                        width: "100%",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        boxSizing: "border-box",
                      }}
                    >
                      <SidebarGroupLabel title="BRAND" />
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                        {displayedBrands.map((b) => (
                          <SidebarCheckbox
                            key={b.name}
                            id={`brand-${b.name}`}
                            checked={selectedBrands.includes(b.name)}
                            onChange={() => handleBrandToggle(b.name)}
                            label={b.name}
                            count={b.count}
                          />
                        ))}
                      </div>
                      {validBrands.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllBrands((prev) => !prev)}
                          style={{
                            fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                            fontWeight: 600,
                            fontSize: "13px",
                            lineHeight: "20px",
                            color: "#D97706",
                            textDecoration: "none",
                            textAlign: "left",
                            cursor: "pointer",
                            padding: 0,
                            backgroundColor: "transparent",
                            border: "none",
                            marginTop: "2px",
                          }}
                          className="hover:opacity-85"
                        >
                          {showAllBrands ? "- View Less" : "+ View More"}
                        </button>
                      )}
                    </div>
                  )}

                  {/* DISCOUNT (Only show rows with count > 0) */}
                  {computedDiscountFilters.length > 0 && (
                    <div
                      style={{
                        width: "100%",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        boxSizing: "border-box",
                      }}
                    >
                      <SidebarGroupLabel title="DISCOUNT" />
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                        {computedDiscountFilters.map((df) => (
                          <SidebarCheckbox
                            key={df.label}
                            id={`discount-${df.label.replace(/\s+/g, "-")}`}
                            checked={selectedDiscounts.includes(df.label)}
                            onChange={() => handleDiscountToggle(df.label)}
                            label={df.label}
                            count={df.count}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* AVAILABILITY (Only show rows with count > 0) */}
                  {computedAvailability.length > 0 && (
                    <div
                      style={{
                        width: "100%",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        paddingBottom: "8px",
                        boxSizing: "border-box",
                      }}
                    >
                      <SidebarGroupLabel title="AVAILABILITY" />
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", width: "100%" }}>
                        {computedAvailability.map((av) => (
                          <SidebarCheckbox
                            key={av.label}
                            id={`availability-${av.label.replace(/\s+/g, "-")}`}
                            checked={
                              av.inStock
                                ? availabilityState.inStock
                                : availabilityState.outOfStock
                            }
                            onChange={(e) =>
                              setAvailabilityState((prev) => ({
                                ...prev,
                                [av.inStock ? "inStock" : "outOfStock"]:
                                  e.target.checked,
                              }))
                            }
                            label={av.label}
                            count={av.count}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CLEAR ALL button */}
                  <button
                    type="button"
                    onClick={handleClearAll}
                    style={{
                      width: "100%",
                      height: "34px",
                      padding: "8px 0",
                      borderRadius: "9999px",
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #FBBF24",
                      fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                      fontWeight: 700,
                      fontSize: "13px",
                      lineHeight: "18px",
                      color: "#111827",
                      textAlign: "center",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "background-color 0.15s ease",
                      boxSizing: "border-box",
                    }}
                    className="hover:bg-[#FFFBEB] focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 outline-none"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </aside>

            {/* RIGHT PRODUCT AREA (Desktop 918px, Full Width below lg) */}
            <section
              className="w-full min-w-0 max-w-full xl:w-[918px] xl:max-w-[918px] xl:flex-none flex flex-col"
            >
              {/* Top Row: Title + count (left) and Sort By (right) - gap to grid 16px */}
              <div
                style={{ marginBottom: "16px" }}
                className="flex items-center justify-between flex-wrap gap-4"
              >
                <div className="flex items-baseline gap-2">
                  <h2 className="text-[18px] font-[800] text-[#101828]">
                    {selectedSubcategory || currentCategory.title || currentCategory.name}
                  </h2>
                  <span className="text-[13px] text-[#667085] font-normal">
                    ({currentCategory.totalProducts || currentCategory.products.length} Products)
                  </span>
                </div>

                <div className="flex items-center gap-2 relative" ref={sortDropdownRef}>
                  <span className="text-[13px] font-[600] text-[#667085] select-none">
                    Sort By:
                  </span>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSortDropdownOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={sortDropdownOpen}
                      className={`inline-flex items-center justify-between gap-2.5 border rounded-full px-4 py-1.5 text-[13px] font-[700] text-[#101828] bg-white cursor-pointer transition-all shadow-2xs hover:bg-[#F9FAFB] focus:outline-none select-none ${
                        sortDropdownOpen
                          ? "border-[#F5B800] ring-2 ring-[#F5B800]/20"
                          : "border-[#E7E8E5]"
                      }`}
                    >
                      <span>
                        {SORT_OPTIONS.find((o) => o.value === sortBy)?.label || sortBy}
                      </span>
                      <ChevronDown
                        size={14}
                        strokeWidth={2.2}
                        className={`text-[#101828] transition-transform duration-200 shrink-0 ${
                          sortDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {sortDropdownOpen && (
                      <div
                        role="listbox"
                        className="absolute right-0 top-full mt-2 z-50 min-w-[200px] bg-white border border-[#E7E8E5] rounded-2xl p-1.5 shadow-[0_12px_30px_rgba(16,24,40,0.12)] animate-scale-up"
                        style={{ fontFamily: "'Manrope', sans-serif" }}
                      >
                        {SORT_OPTIONS.map((opt) => {
                          const isSelected = opt.value === sortBy;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                setSortBy(opt.value);
                                setSortDropdownOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-3.5 py-2 text-[13px] rounded-xl text-left transition-colors cursor-pointer select-none ${
                                isSelected
                                  ? "bg-[#FFF4DA] text-[#101828] font-bold"
                                  : "text-[#101828] hover:bg-[#F4F5F8] font-semibold"
                              }`}
                            >
                              <span>{opt.label}</span>
                              {isSelected && (
                                <Check
                                  size={15}
                                  strokeWidth={2.4}
                                  className="text-[#D49400] shrink-0 ml-2"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Product Grid: 4 columns of 211.5px with 24px gap on desktop, 2 cols on phones, 3 on tablets */}
              {loadingProducts ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5 xl:gap-6 justify-between xl:[grid-template-columns:repeat(4,211.5px)] w-full">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="w-full h-[393px] bg-[#F4F5F8] rounded-[24px] animate-pulse" />
                  ))}
                </div>
              ) : productsError ? (
                <div className="w-full py-8">
                  <ErrorState
                    title="Failed to load products"
                    message={productsError}
                    onRetry={fetchProducts}
                  />
                </div>
              ) : filteredProducts.length > 0 ? (
                <div
                  className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5 xl:gap-6 justify-between xl:[grid-template-columns:repeat(4,211.5px)] w-full"
                >
                  {filteredProducts.map((product) => (
                    <ListingProductCard key={product.id} product={product} />
                  ))}
                </div>
              ) : (
                <div className="w-full py-16 flex flex-col items-center justify-center text-center bg-[#F9FAFB] rounded-3xl border border-dashed border-[#E5E7EB]">
                  <ShoppingBag size={48} className="text-[#9CA3AF] mb-3" />
                  <h3 className="text-base font-bold text-[#111827]">
                    No products found
                  </h3>
                  <p className="text-sm text-[#6B7280] max-w-sm mt-1 mb-4">
                    Try adjusting your filters or price range to find what you are looking for.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#F5B800] text-xs font-bold text-[#101828] hover:bg-[#E0A800] transition-colors"
                  >
                    <RotateCcw size={14} />
                    <span>Clear All Filters</span>
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Mobile Filters and Categories Drawer (< 1024px) */}
      {mobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setMobileFilterOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel from Left */}
          <div
            style={{
              width: "min(320px, 90vw)",
            }}
            className="relative h-full bg-white shadow-2xl flex flex-col z-10 overflow-y-auto p-4 animate-slide-right sidebar-thin-scrollbar font-sans"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#F3F4F6] shrink-0">
              <h3
                style={{
                  fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                  fontWeight: 700,
                  fontSize: "16px",
                  color: "#111827",
                }}
              >
                Filters & Categories
              </h3>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F4F5F8] text-[#111827] cursor-pointer"
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 flex flex-col gap-6">
              {/* Drawer Categories */}
              <div>
                <span
                  style={{
                    fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                    fontWeight: 700,
                    fontSize: "12px",
                    letterSpacing: "0.6px",
                  }}
                  className="text-[#1F2937] uppercase block mb-2"
                >
                  CATEGORIES
                </span>
                <div className="flex flex-col gap-1">
                  {currentCategory.subcategories.map((subcat) => {
                    const isActive = selectedSubcategory === subcat;
                    return (
                      <button
                        key={subcat}
                        type="button"
                        onClick={() => {
                          setSelectedSubcategory(subcat);
                          setMobileFilterOpen(false);
                        }}
                        style={{
                          fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                          fontWeight: isActive ? 700 : 500,
                          fontSize: "13px",
                          color: isActive ? "#C2410C" : "#4B5563",
                          backgroundColor: isActive ? "#FFF7ED" : "transparent",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          textAlign: "left",
                        }}
                        className="transition-colors"
                      >
                        {subcat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-t border-[#F3F4F6]" />

              {/* Drawer Price Range */}
              <div>
                <span
                  style={{
                    fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                    fontWeight: 700,
                    fontSize: "12px",
                    letterSpacing: "0.6px",
                  }}
                  className="text-[#1F2937] uppercase block mb-2"
                >
                  PRICE RANGE
                </span>
                <input
                  type="range"
                  min={currentCategory.priceRange?.min || 0}
                  max={currentCategory.priceRange?.max || 1000}
                  step={10}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="category-range-slider w-full"
                />
                <div className="flex justify-between items-center text-xs font-bold text-[#1F2937] mt-2">
                  <span>₹0</span>
                  <span>₹{Number(maxPrice).toLocaleString()}</span>
                </div>
              </div>

              {/* Drawer Brands */}
              {displayedBrands.length > 0 && (
                <>
                  <hr className="border-t border-[#F3F4F6]" />
                  <div>
                    <span
                      style={{
                        fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        fontWeight: 700,
                        fontSize: "12px",
                        letterSpacing: "0.6px",
                      }}
                      className="text-[#1F2937] uppercase block mb-2"
                    >
                      BRAND
                    </span>
                    <div className="flex flex-col gap-2">
                      {displayedBrands.map((b) => (
                        <SidebarCheckbox
                          key={b.name}
                          id={`drawer-brand-${b.name}`}
                          checked={selectedBrands.includes(b.name)}
                          onChange={() => handleBrandToggle(b.name)}
                          label={b.name}
                          count={b.count}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Drawer Discount */}
              {computedDiscountFilters.length > 0 && (
                <>
                  <hr className="border-t border-[#F3F4F6]" />
                  <div>
                    <span
                      style={{
                        fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        fontWeight: 700,
                        fontSize: "12px",
                        letterSpacing: "0.6px",
                      }}
                      className="text-[#1F2937] uppercase block mb-2"
                    >
                      DISCOUNT
                    </span>
                    <div className="flex flex-col gap-2">
                      {computedDiscountFilters.map((df) => (
                        <SidebarCheckbox
                          key={df.label}
                          id={`drawer-discount-${df.label.replace(/\s+/g, "-")}`}
                          checked={selectedDiscounts.includes(df.label)}
                          onChange={() => handleDiscountToggle(df.label)}
                          label={df.label}
                          count={df.count}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* Drawer Availability */}
              {computedAvailability.length > 0 && (
                <>
                  <hr className="border-t border-[#F3F4F6]" />
                  <div>
                    <span
                      style={{
                        fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        fontWeight: 700,
                        fontSize: "12px",
                        letterSpacing: "0.6px",
                      }}
                      className="text-[#1F2937] uppercase block mb-2"
                    >
                      AVAILABILITY
                    </span>
                    <div className="flex flex-col gap-2">
                      {computedAvailability.map((av) => (
                        <SidebarCheckbox
                          key={av.label}
                          id={`drawer-avail-${av.label.replace(/\s+/g, "-")}`}
                          checked={
                            av.inStock
                              ? availabilityState.inStock
                              : availabilityState.outOfStock
                          }
                          onChange={(e) =>
                            setAvailabilityState((prev) => ({
                              ...prev,
                              [av.inStock ? "inStock" : "outOfStock"]:
                                e.target.checked,
                            }))
                          }
                          label={av.label}
                          count={av.count}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Drawer Actions */}
            <div className="mt-auto pt-4 flex gap-2 border-t border-[#F3F4F6]">
              <button
                type="button"
                onClick={handleClearAll}
                className="flex-1 py-2.5 rounded-full border border-[#FBBF24] text-[13px] font-bold text-[#111827] hover:bg-[#FFFBEB] transition-colors"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 py-2.5 rounded-full bg-[#F5B800] text-[13px] font-bold text-[#111827] hover:bg-[#E0A800] transition-colors"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Footer */}
      <Footer />
    </div>
  );
}
