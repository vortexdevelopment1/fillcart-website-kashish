import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  Star,
  Plus,
  Minus,
  ChevronRight,
  ChevronDown,
  ShoppingBag,
  ArrowRight,
  Heart,
  Truck,
  Store,
  Check,
  Shield,
  BookOpen,
  Maximize2,
  X,
  RotateCcw,
  CheckCircle2,
  Edit2,
  Trash2,
  MessageSquare,
  Home,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import ImageViewer from "../../components/common/ImageViewer.jsx";
import ProductCard from "../../components/common/ProductCard.jsx";
import { useCart } from "../../lib/context/CartContext.jsx";
import { useWishlist } from "../../lib/context/WishlistContext.jsx";
import { useAuth } from "../../lib/context/AuthContext.jsx";
import catalogService from "../../services/catalogService.js";
import customerService from "../../services/customerService.js";
import ErrorState from "../../components/common/ui/ErrorState.jsx";

const MAX_THUMBS = 5;

const defaultFaqsData = [
  {
    id: "faq-delivery",
    question: "How fast is delivery for this product?",
    answer:
      "Orders are delivered in your selected slot — either same-day evening or within 10–30 minutes in quick-delivery zones.",
  },
  {
    id: "faq-repeat",
    question: "Can I schedule a recurring delivery for this item?",
    answer:
      "Yes! Turn on Repeat delivery to receive this item Daily, Weekly, Monthly, or on a Custom schedule, and you can skip, pause, or cancel anytime.",
  },
  {
    id: "faq-freshness",
    question: "How is product quality and freshness ensured?",
    answer:
      "Every item goes through strict quality checks and temperature-appropriate handling from verified local partner stores before dispatch.",
  },
  {
    id: "faq-returns",
    question: "What is the return and replacement policy?",
    answer:
      "If any item arrives damaged, spoiled, or incorrect, report it from your Orders page within 24 hours for an instant replacement or refund.",
  },
];

export default function ProductDetailPage() {
  const { slug: rawSlug, id: rawId } = useParams();
  const slugOrId = rawSlug || rawId;
  const navigate = useNavigate();
  const location = useLocation();
  const navStoreContext = location.state?.storeContext || null;

  const { cart, addToCart, removeFromCart, setShowLoginModal } = useCart();
  const wishlistContext = useWishlist();
  const { user, isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Delivery slots state (loaded from backend /delivery-slots)
  const [deliverySlots, setDeliverySlots] = useState([]);

  // Review management states
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState(null);
  const [editingReviewId, setEditingReviewId] = useState(null);

  const fetchProduct = useCallback(async () => {
    if (!slugOrId) return;
    setLoading(true);
    setError(null);
    try {
      const productData = await catalogService.getProduct(slugOrId);

      // Fetch reviews
      let reviewsData = {
        average: productData.rating || 0,
        totalReviews: productData.reviewCount || 0,
        breakdown: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0, percentage: 0 })),
        reviews: [],
      };
      try {
        const revRes = await customerService.getProductReviews(slugOrId, { page: 1, limit: 10 });
        const dist = revRes.summary?.distribution || {};
        const total = revRes.summary?.count || revRes.items?.length || 0;
        reviewsData = {
          average: revRes.summary?.average ?? productData.rating ?? 0,
          totalReviews: total,
          breakdown: [5, 4, 3, 2, 1].map((stars) => {
            const count = dist[stars] || 0;
            return {
              stars,
              count,
              percentage: total > 0 ? Math.round((count / total) * 100) : 0,
            };
          }),
          reviews: (revRes.items || []).map((rev) => ({
            id: rev.id,
            userId: rev.userId,
            author: rev.displayName || rev.user?.fullName || rev.userName || "Verified Customer",
            rating: rev.rating,
            date: rev.createdAt
              ? new Date(rev.createdAt).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "Recent",
            verified: Boolean(rev.isVerifiedPurchase ?? true),
            title: rev.title || "",
            comment: rev.comment || rev.text || "",
          })),
        };
      } catch (revErr) {
        console.warn("Reviews load failed:", revErr);
      }

      // Fetch Figma "You may also like" showcase products (Daily Care 6-card row), falling back to related products
      let related = [];
      try {
        const homeData = await catalogService.getHome();
        const dailySec = (homeData?.sections || []).find((s) => s.id === "daily-care");
        if (Array.isArray(dailySec?.products) && dailySec.products.length > 0) {
          const ymlOrder = [
            "hydrating-body-lotion",
            "daily-face-cleanser",
            "nourishing-shampoo",
            "fresh-bath-essentials",
            "everyday-skin-duo",
            "personal-care-kit",
          ];
          related = dailySec.products
            .filter((p) => p.slug !== productData.slug)
            .sort((a, b) => {
              const ia = ymlOrder.indexOf(a.slug);
              const ib = ymlOrder.indexOf(b.slug);
              return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
            })
            .slice(0, 6);
        }
      } catch (homeErr) {
        console.warn("Daily care showcase load failed:", homeErr);
      }

      if (related.length === 0) {
        if (Array.isArray(productData.related) && productData.related.length > 0) {
          related = productData.related.filter((p) => p.slug !== productData.slug).slice(0, 6);
        } else if (productData.categoryKey || productData.category?.slug) {
          try {
            const relRes = await catalogService.getProducts({
              category: productData.categoryKey || productData.category?.slug,
              limit: 8,
            });
            related = (relRes.items || []).filter((p) => p.slug !== productData.slug).slice(0, 6);
          } catch (relErr) {
            console.warn("Related products load failed:", relErr);
          }
        }
      }

      setProduct({
        ...productData,
        store: navStoreContext?.store || productData.store?.name || productData.storeName || productData.store || "",
        storeId: navStoreContext?.storeId || productData.storeId || productData.store?.id || null,
        storeSlug: navStoreContext?.storeSlug || productData.storeSlug || productData.store?.slug || "",
        gallery:
          productData.galleryImageUrls?.length > 0
            ? productData.galleryImageUrls
            : [productData.image],
        reviewsCount: productData.reviewCount || 0,
        boughtThisWeek: productData.boughtThisWeekText || "",
        about: productData.description || "",
        seller: {
          name:
            navStoreContext?.store ||
            productData.store?.name ||
            productData.storeName ||
            "FreshMart",
          rating: productData.store?.rating ?? null,
          ratingsCount: productData.store?.reviewCount
            ? `${productData.store.reviewCount} reviews`
            : null,
        },
        delivery: {
          headline: "Get it by",
          highlight: "Today, 7–9 PM",
          sub: productData.store?.freeDeliveryThreshold
            ? `Free delivery on orders above ₹${productData.store.freeDeliveryThreshold}`
            : "Free delivery on orders above ₹499",
        },
        reviewsData,
        faqsData: defaultFaqsData,
      });
      setRelatedProducts(related);
    } catch (err) {
      console.error("Error loading product detail:", err);
      if (err?.status === 404 || err?.code === "NOT_FOUND") {
        setProduct(null);
      } else {
        setError(err?.message || "Failed to load product details.");
      }
    } finally {
      setLoading(false);
    }
  }, [slugOrId]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  // Load dynamic delivery slots from real backend /delivery-slots
  useEffect(() => {
    let isMounted = true;
    async function loadDeliverySlots() {
      try {
        const slots = await customerService.getDeliverySlots(2);
        if (isMounted && Array.isArray(slots) && slots.length > 0) {
          const formatted = slots.map((s) => ({
            id: s.id,
            label: s.label,
            badge: s.badge || null,
          }));
          setDeliverySlots(formatted);
          if (formatted[0]?.label) {
            setScheduleDate(formatted[0].label);
          }
        }
      } catch (err) {
        console.warn("Delivery slots loading failed:", err);
      }
    }
    loadDeliverySlots();
    return () => {
      isMounted = false;
    };
  }, []);

  const refreshReviews = useCallback(async () => {
    if (!slugOrId) return;
    try {
      const revRes = await customerService.getProductReviews(slugOrId, { page: 1, limit: 20 });
      const dist = revRes.summary?.distribution || {};
      const total = revRes.summary?.count || revRes.items?.length || 0;
      const reviewsData = {
        average: revRes.summary?.average ?? 0,
        totalReviews: total,
        breakdown: [5, 4, 3, 2, 1].map((stars) => {
          const count = dist[stars] || 0;
          return {
            stars,
            count,
            percentage: total > 0 ? Math.round((count / total) * 100) : 0,
          };
        }),
        reviews: (revRes.items || []).map((rev) => ({
          id: rev.id,
          userId: rev.userId,
          author: rev.displayName || rev.user?.fullName || rev.userName || "Verified Customer",
          rating: rev.rating,
          date: rev.createdAt
            ? new Date(rev.createdAt).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "Recent",
          verified: Boolean(rev.isVerifiedPurchase ?? true),
          title: rev.title || "",
          comment: rev.comment || rev.text || "",
        })),
      };
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              reviewsData,
              rating: reviewsData.average,
              reviewsCount: total,
            }
          : prev
      );
    } catch (err) {
      console.warn("Reviews refresh failed:", err);
    }
  }, [slugOrId]);

  const handleOpenWriteReview = () => {
    if (!isAuthenticated) {
      if (typeof setShowLoginModal === "function") {
        setShowLoginModal(true);
      }
      return;
    }
    setReviewRating(5);
    setReviewTitle("");
    setReviewComment("");
    setReviewError(null);
    setEditingReviewId(null);
    setShowReviewForm(true);
  };

  const handleEditMyReview = (rev) => {
    setReviewRating(rev.rating || 5);
    setReviewTitle(rev.title || "");
    setReviewComment(rev.comment || "");
    setReviewError(null);
    setEditingReviewId(rev.id);
    setShowReviewForm(true);
  };

  const handleDeleteMyReview = async () => {
    if (!window.confirm("Are you sure you want to delete your review?")) return;
    try {
      setReviewSubmitting(true);
      await customerService.deleteMyReview(slugOrId);
      setShowReviewForm(false);
      setEditingReviewId(null);
      await refreshReviews();
    } catch (err) {
      alert(err.message || "Failed to delete review");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      setReviewError("Please write a comment for your review.");
      return;
    }
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      if (editingReviewId) {
        await customerService.updateMyReview(slugOrId, {
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        });
      } else {
        await customerService.createReview(slugOrId, {
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        });
      }
      setShowReviewForm(false);
      setEditingReviewId(null);
      setReviewTitle("");
      setReviewComment("");
      await refreshReviews();
    } catch (err) {
      setReviewError(err.message || "Failed to save review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  // Gallery state
  const [activeThumbIdx, setActiveThumbIdx] = useState(0);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerStartIndex, setViewerStartIndex] = useState(0);
  const [mainTouchStartX, setMainTouchStartX] = useState(null);

  // Pack size selection state
  const [selectedPackIdx, setSelectedPackIdx] = useState(0);

  // Schedule subscription states
  const [repeatDelivery, setRepeatDelivery] = useState(true);
  const [selectedFreq, setSelectedFreq] = useState("Weekly");
  const [scheduleDate, setScheduleDate] = useState("");
  const [isScheduleDropdownOpen, setIsScheduleDropdownOpen] = useState(false);
  const scheduleDropdownRef = useRef(null);

  // Close schedule dropdown on outside click or escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        scheduleDropdownRef.current &&
        !scheduleDropdownRef.current.contains(event.target)
      ) {
        setIsScheduleDropdownOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsScheduleDropdownOpen(false);
      }
    }
    if (isScheduleDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isScheduleDropdownOpen]);

  // Local Wishlist state
  const [localWishlisted, setLocalWishlisted] = useState(false);

  // Tabs state: "details" | "reviews" | "faqs"
  const [activeTab, setActiveTab] = useState("details");

  // FAQ accordion open states
  const [openFaqId, setOpenFaqId] = useState(null);

  // Reset pack size and active thumbnail when product changes
  useEffect(() => {
    setActiveThumbIdx(0);
    setSelectedPackIdx(0);
    setSelectedFreq("Weekly");
    setRepeatDelivery(true);
    setIsScheduleDropdownOpen(false);
    window.scrollTo(0, 0);
  }, [slugOrId]);

  // Frequency text mapping (must stay above early returns to satisfy Rules of Hooks)
  const frequencyText = useMemo(() => {
    const timeMatch = scheduleDate.match(/·\s*(.+)$/);
    const timeSlot = timeMatch ? timeMatch[1] : "7–9 PM";
    switch (selectedFreq) {
      case "Daily":
        return `Every day · ${timeSlot}`;
      case "Weekly":
        return `Every Monday · ${timeSlot}`;
      case "Monthly":
        return `Every month · ${timeSlot}`;
      case "Custom":
      default:
        return "Custom schedule";
    }
  }, [selectedFreq, scheduleDate]);

  if (loading) {
    return (
      <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
        <Navbar />
        <main className="grow max-w-[1216px] w-full mx-auto px-4 sm:px-6 xl:px-0 py-8 animate-pulse space-y-8">
          <div className="w-full h-[487px] bg-[#F4F5F8] rounded-[24px]" />
          <div className="w-full h-[200px] bg-[#F4F5F8] rounded-[24px]" />
        </main>
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
        <Navbar />
        <main className="grow flex items-center justify-center py-20 px-4">
          <ErrorState
            title="Failed to load product"
            message={error}
            onRetry={fetchProduct}
          />
        </main>
        <Footer />
      </div>
    );
  }

  // If product not found
  if (!product) {
    return (
      <div className="bg-white min-h-screen text-[#101828] flex flex-col font-sans">
        <Navbar />
        <main className="grow flex items-center justify-center p-8">
          <div className="max-w-md w-full text-center p-8 border border-[#E2E8F0] rounded-[24px] bg-[#F8FAFC]">
            <h1
              style={{
                fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                fontWeight: 700,
                fontSize: "24px",
                color: "#0F172A",
              }}
            >
              Product Not Found
            </h1>
            <p
              style={{
                fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                fontSize: "14px",
                color: "#64748B",
              }}
              className="mt-2"
            >
              We couldn't find the product you're looking for. Please browse our
              fresh catalogue.
            </p>
            <Link
              to="/groceries"
              className="mt-6 inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-[#FBBF24] font-bold text-sm text-[#111827] hover:bg-[#F5B800] transition-colors"
            >
              Back to Groceries
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Active pack size options & selection
  const packSizeOptions =
    Array.isArray(product.packSizes) && product.packSizes.length > 0
      ? product.packSizes
      : [{ label: product.unit || "1 pack", price: product.price, oldPrice: product.oldPrice }];

  const currentPackSize =
    packSizeOptions[selectedPackIdx] || packSizeOptions[0];

  const currentPrice = currentPackSize.price;
  const currentOldPrice = currentPackSize.oldPrice;
  const currentSaveAmount = Math.max(0, currentOldPrice - currentPrice);
  const currentDiscountPercent =
    currentOldPrice > currentPrice
      ? Math.round(((currentOldPrice - currentPrice) / currentOldPrice) * 100)
      : 0;

  const saveText =
    currentSaveAmount > 0
      ? `Save ₹${currentSaveAmount} (${currentDiscountPercent}%)`
      : "";

  // Active gallery image
  const galleryImages =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : [product.image || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688069/fillcart/products/product-bread.png"];

  const activeImage = galleryImages[activeThumbIdx] || galleryImages[0];

  // Cart quantity check for this specific product and pack size
  const productId = `${product.slug || product.name}-${currentPackSize.label}`;
  const cartItem = (cart || []).find(
    (item) => item && (item.id === productId || item.id === product.id)
  );
  const quantity = cartItem?.quantity || 0;

  // Wishlist state check
  const isWishlisted = wishlistContext?.isInWishlist
    ? wishlistContext.isInWishlist(product.slug || product.id)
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

  const handleAddToCart = () => {
    if (addToCart) {
      addToCart({
        id: productId,
        productId: product.id,
        slug: product.slug,
        name: `${product.name} (${currentPackSize.label})`,
        price: currentPrice,
        oldPrice: currentOldPrice,
        image: activeImage,
        unit: currentPackSize.label,
        store: product.store || product.seller?.name || "",
        storeId: product.storeId || null,
        storeSlug: product.storeSlug || "",
      });
    }
  };

  const handleRemoveFromCart = () => {
    if (removeFromCart) {
      removeFromCart(productId);
    }
  };

  const handleBuyNow = () => {
    handleAddToCart();
    navigate("/cart");
  };

  return (
    <div
      style={{ fontFamily: "var(--font-inter, 'Inter', sans-serif)" }}
      className="bg-white min-h-screen text-[#101828] flex flex-col antialiased selection:bg-[#FDE68A]"
    >
      {/* 1. Standard Navbar */}
      <Navbar />

      <main className="grow pb-24 lg:pb-0">
        <div className="max-w-[1216px] w-full mx-auto px-4 sm:px-6 xl:px-0 pt-4 pb-8">
          {/* 2. Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-[12px] text-[#64748B] mb-4 flex-wrap"
          >
            <Link
              to="/"
              className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors"
            >
              <Home size={13} className="text-[#94A3B8]" />
              <span>Home</span>
            </Link>
            {(() => {
              const catName = typeof product.category === "string" ? product.category : product.category?.name;
              const catSlug = product.categorySlug || product.category?.slug || (catName ? catName.toLowerCase().replace(/[^a-z0-9]+/g, "-") : null);
              if (!catName) return null;
              return (
                <>
                  <ChevronRight size={13} className="text-[#94A3B8]" />
                  <Link
                    to={`/category/${catSlug || "grocery"}`}
                    className="hover:text-[#0F172A] transition-colors"
                  >
                    {catName}
                  </Link>
                </>
              );
            })()}
            {product.subCategory && (
              <>
                <ChevronRight size={13} className="text-[#94A3B8]" />
                <span>{typeof product.subCategory === "string" ? product.subCategory : product.subCategory?.name}</span>
              </>
            )}
            <ChevronRight size={13} className="text-[#94A3B8]" />
            <span className="font-semibold text-[#0F172A] truncate">
              {product.name}
            </span>
          </nav>

          {/* Top section responsive styling */}
          <style>{`
            @media (min-width: 1200px) {
              .pdp-top-grid {
                display: grid !important;
                grid-template-columns: 559px 263.5px 263.5px !important;
                grid-template-rows: 487px !important;
                column-gap: 32px !important;
                align-items: stretch !important;
                height: 487px !important;
              }
              .pdp-top-col {
                grid-column: auto !important;
                height: 487px !important;
                min-height: 0 !important;
                box-sizing: border-box !important;
              }
            }
            @media (max-width: 1199px) {
              .pdp-top-grid {
                height: auto !important;
                grid-template-rows: auto !important;
              }
              .pdp-top-col {
                height: auto !important;
                min-height: 0 !important;
                box-sizing: border-box !important;
              }
            }
          `}</style>

          {/* 3. MAIN DETAIL CARD (width 1216px, padding 32px on desktop, 16px on mobile) */}
          <section
            id="pdp-main-detail-card"
            style={{
              width: "100%",
              maxWidth: "1216px",
              borderRadius: "24px",
              backgroundColor: "#FFFFFF",
              border: "1px solid #F1F5F9",
              boxShadow: "0px 1px 2px 0px rgba(0, 0, 0, 0.05)",
              boxSizing: "border-box",
              height: "auto",
            }}
            className="w-full relative p-4 sm:p-6 lg:p-8"
            aria-label={`${product.name} detail card`}
          >
            {/* Grid of 12 columns (width 1152px, gap 32px, fixed 487px height at >=1200px) */}
            <div className="pdp-top-grid grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">

              {/* a) GALLERY: columns 1-6 (width 559px, height 487px on desktop, full width on mobile) */}
              <div
                className="pdp-top-col w-full max-w-full lg:max-w-[559px] lg:col-span-6 flex flex-col-reverse lg:flex-row gap-3 lg:gap-4 items-center lg:items-start"
              >
                {/* Thumbnails Row (horizontal row on mobile, width 56px vertical on desktop) */}
                <div
                  style={{ boxSizing: "border-box" }}
                  className="flex lg:flex-col gap-3 shrink-0 overflow-x-auto lg:overflow-visible py-1 lg:py-0 w-full lg:w-[56px] no-scrollbar justify-start"
                >
                  {galleryImages.slice(0, MAX_THUMBS).map((img, idx) => {
                    const isPlusNTile =
                      idx === MAX_THUMBS - 1 && galleryImages.length > MAX_THUMBS;
                    const plusNCount = galleryImages.length - MAX_THUMBS;
                    const isActive = idx === activeThumbIdx;

                    if (isPlusNTile) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setViewerStartIndex(idx);
                            setIsViewerOpen(true);
                          }}
                          aria-label={`View all ${galleryImages.length} photos`}
                          style={{
                            width: "56px",
                            height: "56px",
                            borderRadius: "12px",
                            border: isActive
                              ? "2px solid #FBBF24"
                              : "1px solid #E2E8F0",
                            backgroundColor: isActive ? "#FFFBEB" : "#FFFFFF",
                            padding: "2px",
                            boxSizing: "border-box",
                            position: "relative",
                          }}
                          className="overflow-hidden flex items-center justify-center shrink-0 cursor-pointer transition-all hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                        >
                          <img
                            src={img}
                            alt={`${product.name} thumb ${idx + 1}`}
                            className="w-full h-full object-cover rounded-[9px]"
                            onError={(e) => {
                              e.currentTarget.src = "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&auto=format&fit=crop&q=80";
                            }}
                          />
                          {/* +N Overlay */}
                          <div
                            style={{
                              position: "absolute",
                              top: "2px",
                              left: "2px",
                              right: "2px",
                              bottom: "2px",
                              borderRadius: "9px",
                              backgroundColor: "rgba(16, 24, 40, 0.70)",
                              fontFamily: "'Inter', sans-serif",
                              fontWeight: 800,
                              fontSize: "15px",
                              color: "#FFFFFF",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            +{plusNCount}
                          </div>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveThumbIdx(idx)}
                        aria-label={`Show image ${idx + 1} of ${galleryImages.length}`}
                        style={{
                          width: "56px",
                          height: "56px",
                          borderRadius: "12px",
                          border: isActive
                            ? "2px solid #FBBF24"
                            : "1px solid #E2E8F0",
                          backgroundColor: isActive ? "#FFFBEB" : "#FFFFFF",
                          padding: "2px",
                          boxSizing: "border-box",
                        }}
                        className="overflow-hidden flex items-center justify-center shrink-0 cursor-pointer transition-all hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                      >
                        <img
                          src={img}
                          alt={`${product.name} thumb ${idx + 1}`}
                          className="w-full h-full object-cover rounded-[9px]"
                          onError={(e) => {
                            e.currentTarget.src = "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&auto=format&fit=crop&q=80";
                          }}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* MAIN IMAGE BOX: width 487px, height 487px, radius 16px, background #F8FAFC */}
                <div
                  id="pdp-main-image-box"
                  onClick={() => {
                    setViewerStartIndex(activeThumbIdx);
                    setIsViewerOpen(true);
                  }}
                  onTouchStart={(e) => {
                    if (galleryImages.length > 1) {
                      setMainTouchStartX(e.touches[0].clientX);
                    }
                  }}
                  onTouchEnd={(e) => {
                    if (mainTouchStartX !== null && galleryImages.length > 1) {
                      const dx = mainTouchStartX - e.changedTouches[0].clientX;
                      if (Math.abs(dx) >= 50) {
                        if (dx > 0) {
                          setActiveThumbIdx((prev) => (prev + 1) % galleryImages.length);
                        } else {
                          setActiveThumbIdx((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
                        }
                      }
                      setMainTouchStartX(null);
                    }
                  }}
                  style={{
                    borderRadius: "16px",
                    border: "1px solid rgba(241, 245, 249, 0.8)",
                    backgroundColor: "#F8FAFC",
                    boxSizing: "border-box",
                    cursor: "zoom-in",
                  }}
                  className="relative flex items-center justify-center shrink-0 overflow-hidden w-full max-w-full lg:max-w-[487px] aspect-[4/3] lg:aspect-auto lg:h-[487px] p-3 sm:p-4 lg:p-6"
                >
                  {/* Photo container with specified drop shadows */}
                  <img
                    src={activeImage}
                    alt={product.name}
                    onError={(e) => {
                      e.currentTarget.src = "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=1000&auto=format&fit=crop&q=85";
                    }}
                    style={{
                      filter:
                        "drop-shadow(0px 20px 26px rgba(0, 0, 0, 0.03)) drop-shadow(0px 8px 10px rgba(0, 0, 0, 0.08))",
                    }}
                    className="w-full h-full max-w-[371.44px] max-h-[413.95px] object-contain select-none transition-transform duration-300 hover:scale-105"
                  />

                  {/* Photo Counter Pill: bottom-left 16px inset, #101828B3, Inter 700 12px, padding 6px 12px, radius 999px */}
                  {galleryImages.length > 1 && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: "16px",
                        left: "16px",
                        backgroundColor: "rgba(16, 24, 40, 0.70)",
                        borderRadius: "999px",
                        padding: "6px 12px",
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: 700,
                        fontSize: "12px",
                        color: "#FFFFFF",
                        lineHeight: 1,
                        zIndex: 10,
                        pointerEvents: "none",
                      }}
                    >
                      {activeThumbIdx + 1} / {galleryImages.length}
                    </div>
                  )}

                  {/* Heart button (top 16px, right 16px): 36x36 circle */}
                  <button
                    type="button"
                    onClick={handleToggleWishlist}
                    aria-label={
                      isWishlisted ? "Remove from wishlist" : "Add to wishlist"
                    }
                    style={{
                      position: "absolute",
                      top: "16px",
                      right: "16px",
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      backgroundColor: "#FFFFFF",
                      boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
                      boxSizing: "border-box",
                    }}
                    className="flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer z-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                  >
                    <Heart
                      size={18}
                      strokeWidth={2}
                      className={
                        isWishlisted
                          ? "fill-[#EF4444] text-[#EF4444]"
                          : "text-[#64748B] hover:text-[#EF4444]"
                      }
                    />
                  </button>

                  {/* Expand button (bottom 16px, right 16px): 32x32 circle */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewerStartIndex(activeThumbIdx);
                      setIsViewerOpen(true);
                    }}
                    aria-label="View full size image"
                    style={{
                      position: "absolute",
                      bottom: "16px",
                      right: "16px",
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      backgroundColor: "#FFFFFF",
                      boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
                      boxSizing: "border-box",
                    }}
                    className="flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer z-10 text-[#64748B] hover:text-[#0F172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                  >
                    <Maximize2 size={16} />
                  </button>
                </div>
              </div>

              {/* b) PRODUCT INFO: columns 7-9 (width 263.5px on desktop, full width below lg) */}
              <div
                className="pdp-top-col w-full max-w-full lg:max-w-[263.5px] lg:col-span-3 flex flex-col justify-start"
              >
                {/* TOP GROUP: gap 16px (badge, title, reviews, price, pack size) */}
                <div className="flex flex-col gap-4">
                  {/* 1. BADGE ROW: width 263.5px, height 27px */}
                  <div
                    style={{ width: "100%", height: "27px", boxSizing: "border-box" }}
                    className="flex items-center"
                  >
                    {product.badge && (
                      <span
                        style={{
                          height: "25px",
                          padding: "4px 10px",
                          borderRadius: "6px",
                          backgroundColor: "#059669",
                          fontWeight: 700,
                          fontSize: "12px",
                          lineHeight: "16px",
                          color: "#FFFFFF",
                          letterSpacing: "0.5px",
                          boxSizing: "border-box",
                          margin: 0,
                        }}
                        className="inline-flex items-center uppercase select-none"
                      >
                        {product.badge}
                      </span>
                    )}
                  </div>

                  {/* 2. TITLE BLOCK: width 263.5px, min-height 60px, height auto, gap 4px */}
                  <div
                    style={{ width: "100%", minHeight: "60px", boxSizing: "border-box" }}
                    className="flex flex-col gap-1"
                  >
                    <h1
                      style={{
                        fontWeight: 700,
                        fontSize: "28px",
                        lineHeight: "32px",
                        letterSpacing: "-0.5px",
                        color: "#0F172A",
                        margin: 0,
                      }}
                      className="line-clamp-2"
                    >
                      {product.name}
                    </h1>
                    <div className="flex items-center gap-2 text-sm text-[#64748B]">
                      <span
                        style={{ fontWeight: 500, fontSize: "14px", lineHeight: "20px", margin: 0 }}
                        className="whitespace-nowrap shrink-0"
                      >
                        {currentPackSize.label}
                      </span>
                      <span
                        style={{
                          width: "1px",
                          height: "14px",
                          backgroundColor: "#CBD5E1",
                        }}
                      />
                      <span
                        style={{ fontWeight: 500, fontSize: "14px", lineHeight: "20px", margin: 0 }}
                        className="truncate"
                      >
                        {product.tagline || "Fresh & Farm Sourced"}
                      </span>
                    </div>
                  </div>

                  {/* 3. REVIEW BOX: width 263.5px, height 36px */}
                  <div
                    style={{ width: "100%", height: "36px", boxSizing: "border-box" }}
                    className="flex items-center gap-2 select-none"
                  >
                    <Star
                      size={14}
                      className="fill-[#F59E0B] text-[#F59E0B] shrink-0"
                    />
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "13px",
                        lineHeight: "16px",
                        color: "#0F172A",
                        margin: 0,
                      }}
                    >
                      {product.rating}
                    </span>
                    <span
                      style={{
                        fontWeight: 500,
                        fontSize: "12px",
                        lineHeight: "16px",
                        color: "#64748B",
                        margin: 0,
                      }}
                    >
                      ({product.reviewsCount} reviews)
                    </span>
                    {product.boughtThisWeek && (
                      <>
                        <span
                          style={{
                            width: "1px",
                            height: "12px",
                            backgroundColor: "#CBD5E1",
                          }}
                        />
                        <span
                          style={{
                            fontWeight: 500,
                            fontSize: "12px",
                            lineHeight: "16px",
                            color: "#64748B",
                            margin: 0,
                          }}
                        >
                          {product.boughtThisWeek}
                        </span>
                      </>
                    )}
                  </div>

                  {/* 4. PRICE BOX: width 263.5px, height 45px */}
                  <div
                    style={{ width: "100%", height: "45px", boxSizing: "border-box" }}
                    className="flex items-center gap-2.5"
                  >
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: "32px",
                        lineHeight: "40px",
                        letterSpacing: "-1px",
                        color: "#0F172A",
                        margin: 0,
                      }}
                    >
                      ₹{currentPrice}
                    </span>
                    {currentOldPrice > currentPrice && (
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: "16px",
                          lineHeight: "20px",
                          color: "#94A3B8",
                          textDecoration: "line-through",
                          margin: 0,
                        }}
                      >
                        ₹{currentOldPrice}
                      </span>
                    )}
                    {saveText && (
                      <span
                        style={{
                          backgroundColor: "#ECFDF5",
                          border: "1px solid #A7F3D0",
                          color: "#059669",
                          fontWeight: 600,
                          fontSize: "12px",
                          lineHeight: "16px",
                          padding: "3px 8px",
                          borderRadius: "6px",
                          boxSizing: "border-box",
                          margin: 0,
                        }}
                        className="whitespace-nowrap"
                      >
                        {saveText}
                      </span>
                    )}
                  </div>

                  {/* 5. PACK SIZE: width 263.5px on desktop, tight 6px label-to-pill gap */}
                  <div
                    style={{ width: "100%", boxSizing: "border-box" }}
                    className="flex flex-col gap-1.5"
                  >
                    <label
                      style={{
                        fontWeight: 600,
                        fontSize: "13px",
                        lineHeight: "18px",
                        color: "#475569",
                        margin: 0,
                      }}
                    >
                      Pack Size
                    </label>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: "8px",
                      }}
                    >
                      {packSizeOptions.map((pack, idx) => {
                        const isSelected = idx === selectedPackIdx;
                        return (
                          <button
                            key={pack.label}
                            type="button"
                            onClick={() => setSelectedPackIdx(idx)}
                            aria-pressed={isSelected}
                            style={{
                              height: "36px",
                              borderRadius: "8px",
                              border: isSelected
                                ? "1px solid #FBBF24"
                                : "1px solid #E2E8F0",
                              backgroundColor: isSelected ? "#FFFBEB" : "#FFFFFF",
                              color: isSelected ? "#B45309" : "#334155",
                              fontWeight: 600,
                              fontSize: "13px",
                              lineHeight: "18px",
                              padding: 0,
                              boxSizing: "border-box",
                            }}
                            className="flex items-center justify-center cursor-pointer transition-colors hover:border-[#FBBF24]"
                          >
                            {pack.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* BOTTOM GROUP: Add to Cart (48px) + Buy Now (50px), gap 10px, 34px spacer below Pack Size matching Figma */}
                <div
                  style={{ width: "100%", marginTop: "34px", boxSizing: "border-box" }}
                  className="flex flex-col gap-[10px] max-lg:hidden"
                >
                  {/* Add to Cart button / Stepper */}
                  {quantity === 0 ? (
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      style={{
                        width: "100%",
                        height: "48px",
                        padding: 0,
                        borderRadius: "12px",
                        backgroundColor: "#FBBF24",
                        boxShadow: "0px 1px 2px 0px #FDE68A",
                        fontWeight: 700,
                        fontSize: "14px",
                        lineHeight: "20px",
                        color: "#111827",
                        boxSizing: "border-box",
                      }}
                      className="inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:bg-[#F5B800] active:scale-[0.98]"
                    >
                      <span>Add to Cart</span>
                      <ShoppingBag size={16} className="text-[#111827]" />
                    </button>
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "48px",
                        borderRadius: "12px",
                        backgroundColor: "#FBBF24",
                        boxShadow: "0px 1px 2px 0px #FDE68A",
                        boxSizing: "border-box",
                      }}
                      className="inline-flex items-center justify-between px-4 select-none"
                    >
                      <button
                        type="button"
                        onClick={handleRemoveFromCart}
                        aria-label="Decrease quantity"
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
                      >
                        <Minus size={16} className="text-[#111827]" />
                      </button>
                      <span className="font-bold text-sm text-[#111827] leading-[20px]">
                        {quantity} in cart
                      </span>
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        aria-label="Increase quantity"
                        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
                      >
                        <Plus size={16} className="text-[#111827]" />
                      </button>
                    </div>
                  )}

                  {/* Buy Now button */}
                  <button
                    id="pdp-buy-now-btn"
                    type="button"
                    onClick={handleBuyNow}
                    style={{
                      width: "100%",
                      height: "50px",
                      padding: 0,
                      borderRadius: "12px",
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #FDE68A",
                      fontWeight: 700,
                      fontSize: "14px",
                      lineHeight: "20px",
                      color: "#111827",
                      boxSizing: "border-box",
                    }}
                    className="inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:bg-[#FFFBEB] active:scale-[0.98]"
                  >
                    <span>Buy Now</span>
                    <ArrowRight size={16} className="text-[#111827]" />
                  </button>
                </div>
              </div>

              {/* c) RIGHT COLUMN: columns 10-12 (width 263.5px on desktop, full width below lg) */}
              <div
                className="pdp-top-col w-full max-w-full lg:max-w-[263.5px] lg:col-span-3 flex flex-col gap-3"
              >
                {/* 1. DELIVERY BOX ("Get it by"): width 263.5px, height 68px, padding 12px */}
                <div
                  id="pdp-delivery-box"
                  style={{
                    width: "100%",
                    height: "68px",
                    padding: "12px",
                    borderRadius: "16px",
                    backgroundColor: "#FFFEF1",
                    boxSizing: "border-box",
                  }}
                  className="flex items-center justify-between border border-[#FEF3C7] shrink-0"
                >
                  <div className="flex items-center gap-3">
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "10px",
                        backgroundColor: "#FEF3C7",
                        boxSizing: "border-box",
                      }}
                      className="flex items-center justify-center shrink-0 text-[#F59E0B]"
                    >
                      <Truck size={20} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: "12.5px",
                            lineHeight: "16px",
                            color: "#0F172A",
                            margin: 0,
                          }}
                        >
                          {product.delivery?.headline || "Get it by"}
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "12.5px",
                            lineHeight: "16px",
                            color: "#059669",
                            margin: 0,
                          }}
                        >
                          {product.delivery?.highlight || "Today, 7–9 PM"}
                        </span>
                      </div>
                      <span
                        style={{
                          fontWeight: 500,
                          fontSize: "10.5px",
                          lineHeight: "14px",
                          color: "#64748B",
                          margin: 0,
                        }}
                        className="truncate"
                      >
                        {product.delivery?.sub || "Free delivery on orders above ₹499"}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-[#94A3B8] shrink-0" />
                </div>

                {/* 2. SCHEDULE DELIVERY CARD: width 263.5px, height 339px (fixed when repeat on, auto when off) */}
                <div
                  id="pdp-schedule-card"
                  style={{
                    width: "100%",
                    minHeight: repeatDelivery ? "339px" : "auto",
                    padding: "12px",
                    borderRadius: "16px",
                    backgroundColor: "#FFFFFF",
                    boxShadow: "0px 0px 4px 0px rgba(0, 0, 0, 0.25)",
                    border: "1px solid #F1F5F9",
                    boxSizing: "border-box",
                  }}
                  className="flex flex-col gap-2 justify-between shrink-0"
                >
                  {/* Child 1: Title "Schedule delivery" (height 20px, 13px / line-height 20px) */}
                  <span
                    style={{
                      height: "20px",
                      fontWeight: 700,
                      fontSize: "13px",
                      lineHeight: "20px",
                      color: "#334155",
                      margin: 0,
                      boxSizing: "border-box",
                      display: "block",
                    }}
                  >
                    Schedule delivery
                  </span>

                  {/* Child 2: Date field dropdown (height 32px, font 12px, line-height 16px, padding 0 12px) */}
                  <div className="relative w-full" ref={scheduleDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsScheduleDropdownOpen((prev) => !prev)}
                      aria-haspopup="listbox"
                      aria-expanded={isScheduleDropdownOpen}
                      style={{
                        height: "32px",
                        borderRadius: "8px",
                        padding: "0 12px",
                        fontWeight: 500,
                        fontSize: "12px",
                        lineHeight: "16px",
                        color: "#334155",
                        boxSizing: "border-box",
                        margin: 0,
                      }}
                      className={`w-full flex items-center justify-between cursor-pointer transition-all border ${
                        isScheduleDropdownOpen
                          ? "bg-white border-[#F5B800] ring-2 ring-[#F5B800]/25 shadow-xs"
                          : "bg-[#F1F5F9] border-transparent hover:bg-[#E2E8F0]"
                      }`}
                    >
                      <span className="truncate pr-2 font-medium">
                        {scheduleDate || (deliverySlots.length === 0 ? "No delivery slots available" : "Select delivery slot")}
                      </span>
                      <ChevronDown
                        size={14}
                        className={`text-[#64748B] transition-transform duration-200 shrink-0 ${
                          isScheduleDropdownOpen ? "rotate-180 text-[#D49400]" : ""
                        }`}
                      />
                    </button>

                    {/* Popover dropdown list */}
                    {isScheduleDropdownOpen && (
                      <div
                        role="listbox"
                        aria-label="Delivery time slots"
                        className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-[#E2E8F0] rounded-xl p-1.5 shadow-[0_12px_28px_rgba(15,23,42,0.15)] animate-scale-up max-h-[220px] overflow-y-auto"
                        style={{ boxSizing: "border-box" }}
                      >
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                          Select Delivery Slot
                        </div>
                        {deliverySlots.length === 0 ? (
                          <div className="px-2.5 py-2 text-[12px] text-[#64748B] font-medium">
                            No delivery slots available right now.
                          </div>
                        ) : deliverySlots.map((slot) => {
                          const isSelected = scheduleDate === slot.label;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                setScheduleDate(slot.label);
                                setIsScheduleDropdownOpen(false);
                              }}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[12px] rounded-lg text-left transition-colors cursor-pointer select-none my-0.5 ${
                                isSelected
                                  ? "bg-[#FFF4DA] text-[#101828] font-bold"
                                  : "text-[#334155] hover:bg-[#F8FAFC] font-medium"
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate">{slot.label}</span>
                                {slot.badge && !isSelected && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-full bg-[#F1F5F9] text-[#64748B] shrink-0">
                                    {slot.badge}
                                  </span>
                                )}
                              </div>
                              {isSelected && (
                                <Check size={14} className="text-[#D49400] shrink-0 ml-1.5 stroke-[2.5]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Child 3: Repeat row wrapper: border-top 1px, pt 8px, row height 22px, total height 31px */}
                  <div
                    style={{
                      height: "31px",
                      borderTop: "1px solid #F1F5F9",
                      paddingTop: "8px",
                      boxSizing: "border-box",
                      margin: 0,
                    }}
                    className="flex items-center justify-between"
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "13px",
                        lineHeight: "20px",
                        color: "#0F172A",
                        margin: 0,
                      }}
                    >
                      Repeat delivery
                    </span>

                    {/* Toggle switch 36x20 */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={repeatDelivery}
                      onClick={() => setRepeatDelivery((prev) => !prev)}
                      style={{
                        width: "36px",
                        height: "20px",
                        borderRadius: "9999px",
                        backgroundColor: repeatDelivery ? "#059669" : "#CBD5E1",
                        padding: "2px",
                        boxSizing: "border-box",
                        margin: 0,
                      }}
                      className="relative inline-flex items-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
                    >
                      <span
                        style={{
                          width: "16px",
                          height: "16px",
                          borderRadius: "50%",
                          backgroundColor: "#FFFFFF",
                          transform: repeatDelivery
                            ? "translateX(16px)"
                            : "translateX(0)",
                        }}
                        className="inline-block transition-transform duration-200 shadow-xs"
                      />
                    </button>
                  </div>

                  {/* Child 4: Subtext (height 16px, 12px / line-height 16px) */}
                  <p
                    style={{
                      height: "16px",
                      fontWeight: 500,
                      fontSize: "12px",
                      lineHeight: "16px",
                      color: "#64748B",
                      margin: 0,
                      boxSizing: "border-box",
                    }}
                  >
                    Subscribe to get this product regularly.
                  </p>

                  {/* Frequency buttons & subscription summary (hidden when toggle off) */}
                  {repeatDelivery && (
                    <>
                      {/* Child 5: Frequency 2x2 grid (height 72px: 2 rows of 32px + gap 8px) */}
                      <div
                        style={{
                          height: "72px",
                          gap: "8px",
                          boxSizing: "border-box",
                          margin: 0,
                        }}
                        className="grid grid-cols-2"
                      >
                        {["Daily", "Weekly", "Monthly", "Custom"].map((freq) => {
                          const isSelected = freq === selectedFreq;
                          return (
                            <button
                              key={freq}
                              type="button"
                              onClick={() => setSelectedFreq(freq)}
                              style={{
                                height: "32px",
                                borderRadius: "8px",
                                border: isSelected
                                  ? "1px solid #059669"
                                  : "1px solid #E2E8F0",
                                backgroundColor: isSelected
                                  ? "#059669"
                                  : "#FFFFFF",
                                color: isSelected ? "#FFFFFF" : "#334155",
                                fontWeight: 600,
                                fontSize: "12px",
                                lineHeight: "16px",
                                padding: 0,
                                boxSizing: "border-box",
                                margin: 0,
                              }}
                              className="flex items-center justify-center cursor-pointer transition-colors"
                            >
                              {freq}
                            </button>
                          );
                        })}
                      </div>

                      {/* Child 6: Subscription box */}
                      <div
                        style={{
                          minHeight: "72px",
                          backgroundColor: "#F8FAFC",
                          borderRadius: "8px",
                          padding: "10px 12px",
                          boxSizing: "border-box",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: "2px",
                          margin: 0,
                        }}
                      >
                        {/* Line 1: Your subscription bold */}
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "12px",
                            lineHeight: "16px",
                            color: "#0F172A",
                            margin: 0,
                            display: "block",
                          }}
                        >
                          Your subscription
                        </span>

                        {/* Line 2: Product + pack size */}
                        <span
                          style={{
                            fontWeight: 500,
                            fontSize: "12px",
                            lineHeight: "16px",
                            color: "#334155",
                            margin: 0,
                            display: "block",
                          }}
                          className="truncate"
                        >
                          {product.name} · {currentPackSize.label} x 1
                        </span>

                        {/* Line 3: Frequency text */}
                        <span
                          style={{
                            fontWeight: 500,
                            fontSize: "11px",
                            lineHeight: "15px",
                            color: "#64748B",
                            margin: 0,
                            display: "block",
                          }}
                          className="truncate"
                        >
                          {frequencyText}
                        </span>

                        {/* Line 4: Per delivery on left, Price on right */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontSize: "12px",
                            lineHeight: "16px",
                            marginTop: "2px",
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 500,
                              fontSize: "12px",
                              lineHeight: "16px",
                              color: "#475569",
                              margin: 0,
                            }}
                          >
                            Per delivery
                          </span>
                          <span
                            aria-label={`Per delivery ₹${currentPrice}`}
                            style={{
                              fontWeight: 700,
                              fontSize: "14px",
                              lineHeight: "16px",
                              color: "#0F172A",
                              margin: 0,
                              flexShrink: 0,
                            }}
                          >
                            ₹{currentPrice}
                          </span>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Child 7: Footer note (height 16px, 12px / line-height 16px) */}
                  <span
                    style={{
                      height: "16px",
                      fontWeight: 500,
                      fontSize: "12px",
                      lineHeight: "16px",
                      color: "#64748B",
                      margin: 0,
                      boxSizing: "border-box",
                      display: "block",
                    }}
                  >
                    Skip, pause or cancel anytime.
                  </span>
                </div>

                {/* 3. SELLER BOX: width 263.5px, height 56px, padding 10px 12px */}
                <div
                  id="pdp-seller-box"
                  style={{
                    width: "100%",
                    height: "56px",
                    padding: "10px 12px",
                    borderRadius: "16px",
                    backgroundColor: "#FFFEF1",
                    boxSizing: "border-box",
                    margin: 0,
                  }}
                  className="flex items-center justify-between border border-[#FEF3C7] shrink-0"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      style={{
                        width: "32px",
                        height: "32px",
                        borderRadius: "8px",
                        backgroundColor: "#FEF3C7",
                        boxSizing: "border-box",
                      }}
                      className="flex items-center justify-center shrink-0 text-[#F59E0B]"
                    >
                      <Store size={18} />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1">
                        <span
                          style={{
                            fontWeight: 500,
                            fontSize: "12px",
                            lineHeight: "16px",
                            color: "#64748B",
                            margin: 0,
                          }}
                        >
                          Sold by
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "12px",
                            lineHeight: "16px",
                            color: "#0F172A",
                            margin: 0,
                          }}
                        >
                          {product.seller?.name || "FreshMart"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] leading-[14px] text-[#64748B] m-0">
                        <Star
                          size={11}
                          className="fill-[#F59E0B] text-[#F59E0B]"
                        />
                        <span style={{ fontSize: "11px", lineHeight: "14px", margin: 0 }}>
                          {product.seller?.rating ?? "4.8"}
                          {" "}({product.seller?.ratingsCount || "8.2k+ ratings"})
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-[#94A3B8] shrink-0" />
                </div>
              </div>
            </div>
          </section>

          {/* 4. TABS (margin-top 32px) */}
          <div
            style={{
              borderBottom: "1px solid #E2E8F0",
              gap: "28px",
            }}
            className="mt-8 flex items-center flex-wrap"
            role="tablist"
            aria-label="Product detailed information tabs"
          >
            <button
              type="button"
              role="tab"
              id="tab-details"
              aria-controls="panel-details"
              aria-selected={activeTab === "details"}
              onClick={() => setActiveTab("details")}
              style={{
                fontWeight: activeTab === "details" ? 700 : 600,
                fontSize: "14px",
                color: activeTab === "details" ? "#F5B800" : "#475569",
                borderBottom:
                  activeTab === "details" ? "2px solid #F5B800" : "2px solid transparent",
                paddingBottom: "12px",
                marginBottom: "-1px",
              }}
              className="cursor-pointer transition-colors whitespace-nowrap"
            >
              Product Details
            </button>

            <button
              type="button"
              role="tab"
              id="tab-reviews"
              aria-controls="panel-reviews"
              aria-selected={activeTab === "reviews"}
              onClick={() => setActiveTab("reviews")}
              style={{
                fontWeight: activeTab === "reviews" ? 700 : 600,
                fontSize: "14px",
                color: activeTab === "reviews" ? "#F5B800" : "#475569",
                borderBottom:
                  activeTab === "reviews" ? "2px solid #F5B800" : "2px solid transparent",
                paddingBottom: "12px",
                marginBottom: "-1px",
              }}
              className="cursor-pointer transition-colors whitespace-nowrap"
            >
              Ratings & Reviews ({product.reviewsCount})
            </button>

            <button
              type="button"
              role="tab"
              id="tab-faqs"
              aria-controls="panel-faqs"
              aria-selected={activeTab === "faqs"}
              onClick={() => setActiveTab("faqs")}
              style={{
                fontWeight: activeTab === "faqs" ? 700 : 600,
                fontSize: "14px",
                color: activeTab === "faqs" ? "#F5B800" : "#475569",
                borderBottom:
                  activeTab === "faqs" ? "2px solid #F5B800" : "2px solid transparent",
                paddingBottom: "12px",
                marginBottom: "-1px",
              }}
              className="cursor-pointer transition-colors whitespace-nowrap"
            >
              FAQs
            </button>
          </div>

          {/* 5. TAB PANELS */}
          {/* TAB 1: PRODUCT DETAILS PANEL */}
          {activeTab === "details" && (
            <div
              id="panel-details"
              role="tabpanel"
              aria-labelledby="tab-details"
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #F1F5F9",
                borderRadius: "24px",
                padding: "32px",
                boxShadow: "0px 1px 2px 0px rgba(0, 0, 0, 0.05)",
                columnGap: "32px",
              }}
              className="mt-6 grid grid-cols-1 md:grid-cols-2 relative"
            >
              {/* LEFT: About this Product */}
              <div className="flex flex-col gap-6 md:pr-4">
                <h3
                  style={{
                    fontWeight: 700,
                    fontSize: "16px",
                    lineHeight: "24px",
                    color: "#0F172A",
                  }}
                >
                  About this Product
                </h3>
                <p
                  style={{
                    fontWeight: 400,
                    fontSize: "14px",
                    lineHeight: "22px",
                    color: "#475569",
                  }}
                >
                  {product.about}
                </p>

                {/* 3 highlight chips in a row (gap 12px) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {product.highlights?.map((hl, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: "#ECFDF5",
                        borderRadius: "12px",
                        padding: "12px",
                      }}
                      className="flex items-start gap-2.5"
                    >
                      <div
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "50%",
                          backgroundColor: "#FFFFFF",
                        }}
                        className="flex items-center justify-center shrink-0 text-[#059669]"
                      >
                        {hl.icon === "check" && <Check size={14} strokeWidth={2.5} />}
                        {hl.icon === "shield" && <Shield size={14} strokeWidth={2.5} />}
                        {hl.icon === "book" && <BookOpen size={14} strokeWidth={2.5} />}
                        {!["check", "shield", "book"].includes(hl.icon) && (
                          <Check size={14} strokeWidth={2.5} />
                        )}
                      </div>
                      <div className="flex flex-col">
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "12px",
                            color: "#0F172A",
                          }}
                        >
                          {hl.title}
                        </span>
                        <span
                          style={{
                            fontWeight: 400,
                            fontSize: "11px",
                            color: "#64748B",
                            lineHeight: "15px",
                          }}
                        >
                          {hl.sub}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Middle vertical divider on desktop */}
              <div
                style={{
                  width: "1px",
                  backgroundColor: "#F1F5F9",
                }}
                className="hidden md:block absolute top-8 bottom-8 left-1/2 -translate-x-1/2"
              />

              {/* RIGHT: Product Information */}
              <div className="flex flex-col gap-6 md:pl-4 mt-6 md:mt-0">
                <h3
                  style={{
                    fontWeight: 700,
                    fontSize: "16px",
                    lineHeight: "24px",
                    color: "#0F172A",
                  }}
                >
                  Product Information
                </h3>

                {/* Table with 1px border and alternate backgrounds */}
                <div
                  style={{
                    border: "1px solid #F1F5F9",
                    borderRadius: "12px",
                    overflow: "hidden",
                  }}
                  className="w-full flex flex-col"
                >
                  {product.info?.map(([label, val], idx) => {
                    const isEven = idx % 2 === 0;
                    const isLast = idx === (product.info.length - 1);
                    return (
                      <div
                        key={label}
                        style={{
                          height: "44px",
                          display: "grid",
                          gridTemplateColumns: "40% 1fr",
                          alignItems: "center",
                          backgroundColor: isEven ? "#F8FAFC" : "#FFFFFF",
                          borderBottom: isLast ? "none" : "1px solid #E9EDF3",
                          padding: "0 16px",
                          fontFamily: "var(--font-inter, 'Inter', sans-serif)",
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 500,
                            fontSize: "13px",
                            color: "#64748B",
                          }}
                        >
                          {label}
                        </span>
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: "13px",
                            color: "#0F172A",
                            textAlign: "left",
                          }}
                          className="truncate"
                        >
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RATINGS & REVIEWS PANEL */}
          {activeTab === "reviews" && (
            <div
              id="panel-reviews"
              role="tabpanel"
              aria-labelledby="tab-reviews"
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #F1F5F9",
                borderRadius: "24px",
                padding: "32px",
                boxShadow: "0px 1px 2px 0px rgba(0, 0, 0, 0.05)",
              }}
              className="mt-6 flex flex-col gap-8"
            >
              {/* Summary Header */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center pb-6 border-b border-[#F1F5F9]">
                <div className="md:col-span-4 flex flex-col items-center md:items-start">
                  <div className="flex items-baseline gap-2">
                    <span
                      style={{
                        fontWeight: 800,
                        fontSize: "48px",
                        color: "#0F172A",
                      }}
                    >
                      {product.reviewsData?.average || product.rating}
                    </span>
                    <span className="text-[#64748B] text-lg font-bold">/ 5</span>
                  </div>
                  <div className="flex items-center gap-1 my-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={18}
                        className="fill-[#F59E0B] text-[#F59E0B]"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[#64748B] font-medium">
                    Based on {product.reviewsData?.totalReviews || product.reviewsCount} customer reviews
                  </span>
                </div>

                <div className="md:col-span-8 flex flex-col gap-2">
                  {product.reviewsData?.breakdown?.map((b) => (
                    <div key={b.stars} className="flex items-center gap-3 text-xs">
                      <span className="w-12 font-bold text-[#334155]">
                        {b.stars} Star
                      </span>
                      <div className="flex-1 h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div
                          style={{ width: `${b.percentage}%` }}
                          className="h-full bg-[#F59E0B] rounded-full"
                        />
                      </div>
                      <span className="w-10 text-right text-[#64748B]">
                        {b.percentage}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review Actions & Form */}
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={18} className="text-[#F5B800]" />
                    <h3 className="font-bold text-base text-[#0F172A]">Customer Feedback</h3>
                  </div>
                  {!showReviewForm && (
                    <button
                      type="button"
                      onClick={handleOpenWriteReview}
                      className="px-4 py-2 rounded-xl bg-[#FFF4DA] text-[#92400E] hover:bg-[#FDE68A] transition-colors text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Edit2 size={13} />
                      Write a Review
                    </button>
                  )}
                </div>

                {/* Inline Review Form (Write or Edit) */}
                {showReviewForm && (
                  <form
                    onSubmit={handleSubmitReview}
                    className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col gap-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[#0F172A]">
                        {editingReviewId ? "Edit Your Review" : "Write a Review"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowReviewForm(false);
                          setEditingReviewId(null);
                        }}
                        className="text-[#94A3B8] hover:text-[#0F172A] text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    {reviewError && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                        {reviewError}
                      </div>
                    )}

                    {/* Star Rating Selector */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-[#475569]">Your Rating</label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            className="p-1 cursor-pointer transition-transform hover:scale-110"
                          >
                            <Star
                              size={20}
                              className={
                                star <= reviewRating
                                  ? "fill-[#F59E0B] text-[#F59E0B]"
                                  : "text-[#CBD5E1]"
                              }
                            />
                          </button>
                        ))}
                        <span className="text-xs font-bold text-[#64748B] ml-2">
                          {reviewRating} of 5 Stars
                        </span>
                      </div>
                    </div>

                    {/* Review Title */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-[#475569]">Title (optional)</label>
                      <input
                        type="text"
                        value={reviewTitle}
                        onChange={(e) => setReviewTitle(e.target.value)}
                        placeholder="e.g. Excellent freshness and taste"
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#0F172A] focus:outline-none focus:border-[#F5B800] focus:ring-1 focus:ring-[#F5B800]"
                      />
                    </div>

                    {/* Review Comment */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-[#475569]">Your Review *</label>
                      <textarea
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share your experience with this item..."
                        required
                        className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#0F172A] focus:outline-none focus:border-[#F5B800] focus:ring-1 focus:ring-[#F5B800] resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowReviewForm(false);
                          setEditingReviewId(null);
                        }}
                        className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-[#475569] text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={reviewSubmitting}
                        className="px-5 py-2 rounded-xl bg-[#F5B800] hover:bg-[#E0A700] text-[#0F172A] text-xs font-bold transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        {reviewSubmitting
                          ? "Submitting..."
                          : editingReviewId
                          ? "Update Review"
                          : "Submit Review"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Customer Reviews */}
              <div className="flex flex-col gap-6">
                {(!product.reviewsData?.reviews || product.reviewsData.reviews.length === 0) ? (
                  <div className="py-8 text-center text-[#64748B] text-xs font-medium bg-[#F8FAFC] rounded-2xl border border-dashed border-[#CBD5E1]">
                    No reviews yet. Be the first to share your thoughts!
                  </div>
                ) : (
                  product.reviewsData?.reviews?.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-[16px] bg-[#F8FAFC] border border-[#F1F5F9] flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#0F172A]">
                            {rev.author}
                          </span>
                          {rev.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                              <CheckCircle2 size={13} /> Verified Purchase
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[#94A3B8]">{rev.date}</span>
                          {isAuthenticated && rev.userId === user?.id && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditMyReview(rev)}
                                className="p-1 text-[#64748B] hover:text-[#0F172A] transition-colors cursor-pointer"
                                title="Edit Review"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={handleDeleteMyReview}
                                className="p-1 text-[#64748B] hover:text-red-500 transition-colors cursor-pointer"
                                title="Delete Review"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={12}
                            className={
                              star <= rev.rating
                                ? "fill-[#F59E0B] text-[#F59E0B]"
                                : "text-[#CBD5E1]"
                            }
                          />
                        ))}
                      </div>

                      {rev.title && (
                        <h4 className="font-bold text-sm text-[#0F172A] mt-1">
                          {rev.title}
                        </h4>
                      )}
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: FAQS PANEL */}
          {activeTab === "faqs" && (
            <div
              id="panel-faqs"
              role="tabpanel"
              aria-labelledby="tab-faqs"
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #F1F5F9",
                borderRadius: "24px",
                padding: "32px",
                boxShadow: "0px 1px 2px 0px rgba(0, 0, 0, 0.05)",
              }}
              className="mt-6 flex flex-col gap-3"
            >
              {product.faqsData?.map((faq, idx) => {
                const faqKey = faq.id ?? idx;
                const isOpen = openFaqId === faqKey;
                const questionText = faq.question || faq.q;
                const answerText = faq.answer || faq.a;
                return (
                  <div
                    key={faqKey}
                    className="border border-[#F1F5F9] rounded-[16px] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faqKey)}
                      className="w-full flex items-center justify-between p-4 text-left font-bold text-sm text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <span>{questionText}</span>
                      <ChevronDown
                        size={16}
                        className={`text-[#64748B] transition-transform ${isOpen ? "rotate-180" : ""
                          }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-sm text-[#475569] leading-relaxed bg-[#F8FAFC]">
                        {answerText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 6. "YOU MAY ALSO LIKE" (margin-top 48px) */}
          <section
            style={{ width: "100%" }}
            className="mt-12"
            aria-label="Related products recommendations"
          >
            <h2
              style={{
                fontWeight: 800,
                fontSize: "22px",
                lineHeight: "28px",
                letterSpacing: "-0.5px",
                color: "#0F172A",
              }}
            >
              You may also like
            </h2>

            {/* 6-column ProductCard grid matching Figma */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 lg:gap-[13px]">
              {relatedProducts.slice(0, 6).map((rel) => (
                <ProductCard
                  key={rel.id || rel.slug}
                  product={rel}
                  wishlistAriaPressed={false}
                />
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Sticky Bottom Action Bar (< 1024px) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E8F0] p-3 shadow-lg flex gap-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))]">
        <button
          type="button"
          onClick={handleAddToCart}
          style={{
            height: "46px",
            borderRadius: "12px",
            backgroundColor: "#FBBF24",
            fontWeight: 700,
            fontSize: "13px",
            color: "#111827",
          }}
          className="flex-1 flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95"
        >
          <span>{quantity > 0 ? `In Cart (${quantity})` : "Add to Cart"}</span>
          <ShoppingBag size={15} />
        </button>

        <button
          type="button"
          onClick={handleBuyNow}
          style={{
            height: "46px",
            borderRadius: "12px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #FDE68A",
            fontWeight: 700,
            fontSize: "13px",
            color: "#111827",
          }}
          className="flex-1 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
        >
          <span>Buy Now</span>
          <ArrowRight size={15} />
        </button>
      </div>

      {/* Image Viewer Lightbox Modal */}
      {isViewerOpen && (
        <ImageViewer
          images={galleryImages}
          startIndex={viewerStartIndex}
          alt={product.name}
          productLabel={`${product.name} · ${currentPackSize.label}`}
          onClose={() => setIsViewerOpen(false)}
        />
      )}

      {/* 7. Standard Footer */}
      <Footer />
    </div>
  );
}
