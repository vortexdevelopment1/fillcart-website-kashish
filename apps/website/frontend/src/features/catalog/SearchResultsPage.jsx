import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import Footer from "../../components/layout/Footer.jsx";
import Navbar from "../../components/layout/Navbar.jsx";
import ProductCard from "../../components/common/ProductCard.jsx";
import { Star, Sparkles, ShoppingBag, Layers, ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { useCart } from "../../lib/context/CartContext.jsx";
import catalogService from "../../services/catalogService.js";
import ErrorState from "../../components/common/ui/ErrorState.jsx";

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const categoryFilter = searchParams.get("cat") || "all";
  const storeFilter = searchParams.get("store") || "";

  const { cart } = useCart();
  const navigate = useNavigate();

  const [matchingProducts, setMatchingProducts] = useState([]);
  const [matchedCategories, setMatchedCategories] = useState([]);
  const [defaultCategories, setDefaultCategories] = useState([]);
  const [matchedStores, setMatchedStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    catalogService
      .getCategories()
      .then((cats) => {
        if (active && Array.isArray(cats)) {
          setDefaultCategories(cats);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchSearchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (query.trim().length >= 2) {
        const res = await catalogService.search({
          q: query.trim(),
          category: categoryFilter !== "all" ? categoryFilter : undefined,
          store: storeFilter || undefined,
          limit: 50,
        });
        setMatchingProducts(res.products || []);
        setMatchedCategories(res.categories || []);
        setMatchedStores(res.stores || []);
      } else {
        const res = await catalogService.getProducts({
          q: query.trim() || undefined,
          category: categoryFilter !== "all" ? categoryFilter : undefined,
          store: storeFilter || undefined,
          limit: 50,
        });
        setMatchingProducts(res.items || []);
        setMatchedCategories([]);
        setMatchedStores([]);
      }
    } catch (err) {
      console.error("Error fetching search results:", err);
      setError(err?.message || "Failed to load search results. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [query, categoryFilter, storeFilter]);

  useEffect(() => {
    fetchSearchData();
  }, [fetchSearchData]);

  // Categories related to the query or live backend categories
  const relatedCategories = useMemo(() => {
    const source = matchedCategories.length > 0 ? matchedCategories : defaultCategories;
    return source.slice(0, 5).map((c) => ({
      id: c.id || c.slug,
      key: c.slug,
      name: c.name,
      img: c.imageUrl || c.heroImage || c.image,
      subtitle: c.subtitle || "Explore category",
    }));
  }, [matchedCategories, defaultCategories]);

  // Similar Products from results
  const similarProducts = useMemo(() => {
    return matchingProducts.length > 6 ? matchingProducts.slice(6, 12) : [];
  }, [matchingProducts]);

  const displayProducts = matchingProducts.length > 6 ? matchingProducts.slice(0, 6) : matchingProducts;

  return (
    <div className="bg-white min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
      {/* Universal Sticky Top Header Navbar */}
      <Navbar />

      {/* SEARCH HEADER */}
      <section className="bg-white border-b border-[#ECEEF2] py-4 sm:py-5">
        <div className="max-w-[1216px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#111925] tracking-tight">
                {query
                  ? `Search Results for "${query}"`
                  : storeFilter
                  ? `Products from "${storeFilter}"`
                  : categoryFilter !== "all"
                  ? `Category: ${categoryFilter}`
                  : "Explore Catalog"}
              </h1>
              <p className="text-xs text-[#6B7280] font-semibold mt-0.5">
                {matchingProducts.length} product{matchingProducts.length === 1 ? "" : "s"} ready for instant 15-30 min delivery
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN PRODUCTS & SIMILAR CATEGORIES PAGE CONTENT */}
      <main className="max-w-[1216px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 flex-1 w-full">

        {/* 1. EXACT MATCHING PRODUCTS GRID (TOP SECTION) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-black text-[#111925] flex items-center gap-2">
              <Sparkles size={18} className="text-[#FEC201]" />
              Exact Product Matches ({matchingProducts.length})
            </h2>
            {query && (
              <span className="text-xs font-bold text-[#111925] bg-[#FCF4E3] px-2.5 py-0.5 rounded-full border border-[#FEC201]/40">
                Direct Matches
              </span>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white border border-[#ECEEF2] rounded-2xl p-3 animate-pulse space-y-3">
                  <div className="aspect-square bg-[#F4F5F8] rounded-xl" />
                  <div className="h-3 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState
              title="Search failed"
              message={error}
              onRetry={fetchSearchData}
            />
          ) : matchingProducts.length === 0 ? (
            <div className="bg-white border border-[#ECEEF2] rounded-3xl p-10 text-center max-w-md mx-auto my-6 space-y-3 shadow-xs">
              <div className="w-14 h-14 bg-[#FCF4E3] text-[#111925] rounded-full flex items-center justify-center mx-auto">
                <ShoppingBag size={24} />
              </div>
              <h3 className="text-base font-extrabold text-[#111925]">No direct products found for "{query}"</h3>
              <p className="text-xs text-[#6B7280] font-medium">
                Try searching for "Tomatoes", "Milk", "Atta", "Paneer", "Rice", or "Burger".
              </p>
              <Link
                to="/category/grocery"
                className="inline-block bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-6 py-2.5 rounded-full text-xs transition-colors cursor-pointer shadow-xs"
              >
                Browse All Categories
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
              {displayProducts.map((p) => (
                <ProductCard key={p.id || p.productId || p._id} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* 2. SIMILAR CATEGORIES SECTION */}
        {relatedCategories.length > 0 && (
          <section className="bg-white border border-[#ECEEF2] rounded-3xl p-5 sm:p-6 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#111925] flex items-center gap-2">
                <Layers size={18} className="text-[#111925]" />
                Similar Categories You Might Like
              </h3>
              <Link to="/category/grocery" className="text-xs font-extrabold text-[#111925] hover:text-[#F5B800] flex items-center gap-1">
                View All Categories <ArrowRight size={12} />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {relatedCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => navigate(`/search?cat=${cat.key}&q=${encodeURIComponent(query)}`)}
                  className="flex items-center gap-2.5 p-2.5 bg-white hover:bg-[#FCF4E3]/30 border border-[#ECEEF2] hover:border-[#FEC201] rounded-2xl transition-all group text-left cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F4F5F8] shrink-0">
                    <img src={cat.img} alt={cat.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[#111925] group-hover:text-[#F5B800] block truncate">
                      {cat.name}
                    </span>
                    <span className="text-[10px] text-[#6B7280] font-semibold block truncate">{cat.subtitle}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 3. SIMILAR & RELATED PRODUCTS SECTION */}
        {similarProducts.length > 0 && (
          <section className="pt-4 border-t border-[#ECEEF2] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-[#111925] flex items-center gap-2">
                <Sparkles size={16} className="text-[#FEC201]" />
                Similar & Related Products
              </h2>
              <span className="text-xs font-bold text-[#6B7280]">Frequently bought together</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {similarProducts.map((sp) => (
                <ProductCard key={sp.id || sp.productId || sp._id} product={sp} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
