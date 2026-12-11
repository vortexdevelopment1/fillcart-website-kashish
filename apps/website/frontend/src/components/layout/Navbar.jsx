import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  MapPin, Search, User, ShoppingCart, ChevronDown, X, Navigation,
  Loader2, Check, Store, Bike, Menu, ExternalLink, ArrowRight,
  LayoutGrid, Sparkles, Plus, AlertCircle, Heart
} from "lucide-react";
import { useCart, buildLocationFromAddress, DEFAULT_GUEST_LOCATION } from "../../lib/context/CartContext.jsx";
import { useWishlist } from "../../lib/context/WishlistContext.jsx";
import customerService from "../../services/customerService.js";
import SearchDropdown from "../navigation/SearchDropdown.jsx";
import Logo from "../common/Logo.jsx";
import CartIcon from "../common/CartIcon.jsx";

const VENDOR_URL =
  import.meta.env.VITE_VENDOR_URL ||
  (import.meta.env.PROD
    ? "https://fillcarts-vendor.vercel.app"
    : "http://localhost:5174");

const RIDER_URL =
  import.meta.env.VITE_RIDER_URL ||
  (import.meta.env.PROD
    ? "https://fillcarts-rider.vercel.app"
    : "http://localhost:5175");

export default function Navbar({ onSearchChange, hideCategoryNav = false }) {
  const [searchParams] = useSearchParams();
  const { cartCount, user, userLocation, changeLocation } = useCart();
  const wishlistContext = useWishlist();
  const wishlistCount = wishlistContext?.wishlistCount ?? 0;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [addressDropdownOpen, setAddressDropdownOpen] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [customCity, setCustomCity] = useState("");
  const [customArea, setCustomArea] = useState("");
  const [customPincode, setCustomPincode] = useState("");

  // More Categories dropdown state & refs
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [focusedMoreIndex, setFocusedMoreIndex] = useState(-1);
  const moreMenuRef = useRef(null);
  const moreButtonRef = useRef(null);
  const moreDropdownRef = useRef(null);
  const moreItemsRef = useRef([]);
  const moreHoverTimeoutRef = useRef(null);
  const [moreCoords, setMoreCoords] = useState(null);
  const [isDesktop, setIsDesktop] = useState(
    typeof window !== "undefined" ? window.innerWidth >= 1024 : false
  );

  const location = useLocation();
  const navigate = useNavigate();
  const currentSearchQuery = location.pathname === "/search" ? searchParams.get("q") || "" : "";
  const addressDropdownRef = useRef(null);
  const userLocationRef = useRef(userLocation);
  userLocationRef.current = userLocation;

  const isNoCategoryNavRoute = [
    "/about",
    "/contact",
    "/careers",
    "/become-vendor",
    "/partner/vendor",
    "/become-rider",
    "/partner/rider",
    "/how-it-works",
    "/support",
    "/faq",
    "/help",
    "/terms",
    "/privacy",
  ].some(
    (route) => location.pathname === route || location.pathname.startsWith(`${route}/`)
  );
  const shouldHideCategoryNav = hideCategoryNav || isNoCategoryNavRoute;

  const displayLocation = useMemo(() => {
    if (!userLocation) return "Indore, 452001";
    if (userLocation.city && userLocation.pincode && userLocation.city !== "Nearby Location") {
      return `${userLocation.city}, ${userLocation.pincode}`;
    }
    if (userLocation.area && !userLocation.area.startsWith("GPS")) {
      return userLocation.pincode
        ? `${userLocation.area}, ${userLocation.pincode}`
        : userLocation.area;
    }
    return "Indore, 452001";
  }, [userLocation]);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Close drawers/dropdowns on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setAddressDropdownOpen(false);
    setMoreMenuOpen(false);
  }, [location.pathname]);

  // Click outside to close address dropdown & more categories dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (addressDropdownRef.current && !addressDropdownRef.current.contains(e.target)) {
        setAddressDropdownOpen(false);
      }
      const isInsideMore =
        (moreMenuRef.current && moreMenuRef.current.contains(e.target)) ||
        (moreDropdownRef.current && moreDropdownRef.current.contains(e.target));
      if (!isInsideMore) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // Keyboard navigation (Esc, Arrow keys) for More dropdown
  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMoreMenuOpen(false);
        moreButtonRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedMoreIndex((prev) => {
          const next = (prev + 1) % moreCategories.length;
          moreItemsRef.current[next]?.focus();
          return next;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedMoreIndex((prev) => {
          const next = (prev - 1 + moreCategories.length) % moreCategories.length;
          moreItemsRef.current[next]?.focus();
          return next;
        });
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [moreMenuOpen]);

  // Saved addresses (authenticated user) + live sync with default address
  const fetchAndSyncAddresses = useCallback(
    async ({ forceApplyDefault = false, showSpinner = false } = {}) => {
      if (!user) {
        setSavedAddresses([]);
        setLoadingAddresses(false);
        return;
      }

      if (showSpinner) setLoadingAddresses(true);
      try {
        const list = (await customerService.getAddresses()) || [];
        setSavedAddresses(list);

        const defaultAddr = list.find((a) => a.isDefault) || list[0] || null;
        const currentLoc = userLocationRef.current;

        if (!defaultAddr) {
          if (currentLoc?.addressId) {
            changeLocation(DEFAULT_GUEST_LOCATION);
          }
          return;
        }

        const selectedExists = Boolean(
          currentLoc?.addressId && list.some((a) => a.id === currentLoc.addressId)
        );
        const shouldSyncToDefault = forceApplyDefault
          ? !currentLoc?.isGps
          : !currentLoc?.isGps &&
            !currentLoc?.isManualCity &&
            (!currentLoc?.addressId ||
              !selectedExists ||
              !currentLoc?.isManualSelection ||
              currentLoc.addressId === defaultAddr.id);

        if (shouldSyncToDefault) {
          const nextLoc = buildLocationFromAddress(defaultAddr, { isManualSelection: false });
          const isSame =
            currentLoc?.addressId === nextLoc.addressId &&
            currentLoc?.city === nextLoc.city &&
            currentLoc?.pincode === nextLoc.pincode &&
            currentLoc?.area === nextLoc.area &&
            currentLoc?.isDefaultAddress === nextLoc.isDefaultAddress &&
            currentLoc?.isManualSelection === nextLoc.isManualSelection;
          if (!isSame) {
            changeLocation(nextLoc);
          }
        }
      } catch (err) {
        console.warn("Could not load navbar addresses:", err);
      } finally {
        setLoadingAddresses(false);
      }
    },
    [user, changeLocation]
  );

  useEffect(() => {
    fetchAndSyncAddresses({ forceApplyDefault: false, showSpinner: true });
  }, [fetchAndSyncAddresses]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleAddressesUpdated = () => {
      fetchAndSyncAddresses({ forceApplyDefault: true, showSpinner: false });
    };
    window.addEventListener("fillcarts:addresses-updated", handleAddressesUpdated);
    return () => {
      window.removeEventListener("fillcarts:addresses-updated", handleAddressesUpdated);
    };
  }, [fetchAndSyncAddresses]);

  useEffect(() => {
    if (addressDropdownOpen && user) {
      fetchAndSyncAddresses({ forceApplyDefault: false, showSpinner: false });
    }
  }, [addressDropdownOpen, user, fetchAndSyncAddresses]);

  // Handle GPS detection
  const handleDetectGps = () => {
    setIsDetectingGps(true);
    setGpsError("");

    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser.");
      setIsDetectingGps(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const gpsLoc = {
          city: "Indore",
          area: "Indore",
          lat,
          lng,
          pincode: "452001",
          formatted: "Indore, 452001",
          isGps: true,
          isUserSelected: true,
        };
        changeLocation(gpsLoc);
        setIsDetectingGps(false);
        setAddressDropdownOpen(false);
      },
      (err) => {
        console.warn("GPS error:", err);
        setGpsError("Could not access GPS. Please choose a saved address or enter manually.");
        setIsDetectingGps(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleSelectAddress = (addr) => {
    changeLocation(buildLocationFromAddress(addr, { isManualSelection: !addr.isDefault }));
    setAddressDropdownOpen(false);
  };

  const handleSaveCustomLocation = (e) => {
    e.preventDefault();
    if (!customCity && !customArea && !customPincode) return;

    changeLocation({
      city: customCity.trim() || "Delivery Location",
      area: customArea.trim() || customCity.trim() || "Indore",
      pincode: customPincode.trim() || "452010",
      state: "India",
      formatted: `${customArea.trim() ? customArea.trim() + ", " : ""}${customCity.trim()} (${customPincode.trim()})`,
      isGps: false,
      isManualCity: true,
      isUserSelected: true,
    });

    setCustomCity("");
    setCustomArea("");
    setCustomPincode("");
    setShowLocationModal(false);
    setAddressDropdownOpen(false);
  };

  // Row 2 Navigation links according to Figma specification
  const row2Links = [
    { label: "All", to: "/", hasIcon: true },
    { label: "Grocery", to: "/category/grocery" },
    { label: "Dairy", to: "/category/dairy" },
    { label: "Electronics", to: "/category/electronics" },
    { label: "Stationery", to: "/category/stationery" },
    { label: "Beauty", to: "/category/beauty" },
  ];

  const moreCategories = [
    { label: "Chicken, Meat & Fish", to: "/category/chicken-meat-fish" },
    { label: "Home Essentials", to: "/category/home-essentials" },
    { label: "Daily Care", to: "/category/daily-care" },
    { label: "Fragrance & Grooming", to: "/category/fragrance-grooming" },
    { label: "Sports", to: "/category/sports" },
    { label: "Pet Care", to: "/category/pet-care" },
    { label: "Paan Corner", to: "/category/paan-corner" },
  ];

  const isMoreActive = moreCategories.some(
    (c) => location.pathname === c.to || location.pathname.startsWith(`${c.to}/`)
  );

  const updateMoreCoords = useCallback(() => {
    if (moreButtonRef.current) {
      const rect = moreButtonRef.current.getBoundingClientRect();
      const menuWidth = 240;
      let right = window.innerWidth - rect.right;
      if (right < 12) right = 12;
      if (window.innerWidth - right - menuWidth < 12) {
        right = Math.max(12, window.innerWidth - menuWidth - 12);
      }
      setMoreCoords({
        top: Math.round(rect.bottom + 6),
        right: Math.round(right),
      });
    }
  }, []);

  useEffect(() => {
    if (!moreMenuOpen || isDesktop) return;
    updateMoreCoords();

    const handleUpdate = () => {
      updateMoreCoords();
    };

    window.addEventListener("scroll", handleUpdate, { passive: true });
    window.addEventListener("resize", handleUpdate, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleUpdate);
      window.removeEventListener("resize", handleUpdate);
    };
  }, [moreMenuOpen, isDesktop, updateMoreCoords]);

  const handleMoreMouseEnter = () => {
    if (window.innerWidth < 1024) return;
    if (moreHoverTimeoutRef.current) clearTimeout(moreHoverTimeoutRef.current);
    setMoreMenuOpen(true);
  };

  const handleMoreMouseLeave = () => {
    if (window.innerWidth < 1024) return;
    moreHoverTimeoutRef.current = setTimeout(() => {
      setMoreMenuOpen(false);
    }, 150);
  };

  const isActiveLink = (to) => {
    if (to === "/") return location.pathname === "/" && !location.search;
    if (to.includes("?")) {
      const [path, search] = to.split("?");
      return location.pathname === path && location.search.includes(search);
    }
    return location.pathname.startsWith(to);
  };

  const rawDisplayName = (user?.fullName || user?.name || "").trim();
  const userInitial = (() => {
    if (rawDisplayName) {
      const parts = rawDisplayName.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return parts[0][0].toUpperCase();
    }
    const em = (user?.email || "").trim();
    return em ? em[0].toUpperCase() : "U";
  })();

  return (
    <header className="w-full sticky top-0 z-50 bg-white shadow-xs border-b border-[#ECEEF2] overflow-x-clip">
      {/* ROW 1: Logo, Deliver To, Wide Search, Login/Profile, Yellow Cart */}
      <div className="max-w-[1216px] mx-auto px-2.5 sm:px-6 lg:px-8 py-2 sm:py-3">
        <div className="flex items-center justify-between gap-1.5 sm:gap-4 lg:gap-6 min-w-0">
          
          {/* Logo Mark + Wordmark */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Mobile Hamburger Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center shrink-0 rounded-xl text-[#111925] hover:bg-[#F4F5F8] transition-colors cursor-pointer"
              aria-label="Open Navigation Menu"
            >
              <Menu size={20} />
            </button>

            {/* Desktop & Tablet Logo (>= 480px) */}
            <div className="hidden min-[480px]:block shrink-0">
              <Logo size="default" />
            </div>

            {/* Compact Phone Logo (410px - 479px) */}
            <div className="hidden min-[410px]:block min-[480px]:hidden shrink-0">
              <Logo size="sm" />
            </div>

            {/* Phone Logo Mark (< 410px): mark only to ensure location + login + cart fit cleanly */}
            <Link
              to="/"
              className="min-[410px]:hidden inline-flex items-center shrink-0 select-none cursor-pointer"
              aria-label="FillCarts home"
            >
              <img
                src="/images/brand/logo.svg"
                alt="FillCarts"
                width={28}
                height={28}
                className="w-7 h-7 shrink-0 object-contain"
              />
            </Link>
          </div>

          {/* Delivery Location Selector */}
          <div className="relative flex-1 min-w-0 lg:flex-none" ref={addressDropdownRef}>
            <button
              type="button"
              onClick={() => setAddressDropdownOpen(!addressDropdownOpen)}
              className="flex items-center gap-1.5 sm:gap-2.5 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl hover:bg-[#F4F5F8] border border-transparent hover:border-[#ECEEF2] transition-all cursor-pointer text-left group select-none max-w-full min-w-0"
              aria-expanded={addressDropdownOpen}
              aria-label="Select delivery address"
            >
              <MapPin
                size={18}
                strokeWidth={2.4}
                className="text-[#D49400] shrink-0"
              />
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-[10px] sm:text-[12px] font-semibold text-[#667085] leading-none mb-0.5">
                  Deliver to
                </span>
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-[12px] sm:text-[14px] font-extrabold text-[#101828] tracking-tight truncate sm:max-w-[160px] lg:max-w-[190px]">
                    {displayLocation}
                  </span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2.4}
                    className={`text-[#101828] transition-transform shrink-0 ${
                      addressDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </div>
            </button>

            {/* Address Selection Dropdown */}
            {addressDropdownOpen && (
              <div className="fixed inset-x-4 top-[64px] sm:absolute sm:inset-auto sm:top-full sm:left-0 sm:mt-2 w-auto sm:w-80 max-w-[calc(100vw-32px)] sm:max-w-none bg-white border border-[#ECEEF2] rounded-2xl shadow-2xl z-[999] overflow-hidden text-left animate-fade-in divide-y divide-slate-100 max-h-[80vh] overflow-y-auto">
                {/* GPS Trigger Option */}
                <div className="p-3 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={isDetectingGps}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white hover:bg-[#FFF8E1] border border-[#ECEEF2] text-left transition-colors cursor-pointer group shadow-2xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#FFF8E1] text-[#111925] flex items-center justify-center">
                        {isDetectingGps ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
                      </div>
                      <div>
                        <div className="text-xs font-black text-[#111925] flex items-center gap-1.5">
                          <span>Use Live GPS Location</span>
                          {userLocation?.isGps && (
                            <span className="text-[9px] bg-[#FEC201] text-[#111925] px-1.5 py-0.2 rounded-full font-bold">ACTIVE</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium">Detect current GPS position</div>
                      </div>
                    </div>
                    {userLocation?.isGps && <Check size={14} className="text-[#111925] shrink-0" />}
                  </button>
                  {gpsError && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1 px-1">{gpsError}</p>
                  )}
                </div>

                {/* Saved Addresses Section (Logged-in User) */}
                <div className="p-3 max-h-56 overflow-y-auto space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1 mb-1 flex items-center justify-between">
                    <span>Saved Delivery Addresses</span>
                    {user && (
                      <Link
                        to="/profile/addresses"
                        onClick={() => setAddressDropdownOpen(false)}
                        className="text-[10px] text-[#111925] font-bold hover:underline"
                      >
                        Manage
                      </Link>
                    )}
                  </div>

                  {user ? (
                    loadingAddresses ? (
                      <div className="p-3 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                        <Loader2 size={14} className="animate-spin text-[#FEC201]" />
                        <span>Loading saved addresses...</span>
                      </div>
                    ) : savedAddresses.length > 0 ? (
                      savedAddresses.map((addr) => {
                        const isCurrent = userLocation?.addressId
                          ? userLocation.addressId === addr.id
                          : !userLocation?.isGps &&
                            !userLocation?.isManualCity &&
                            Boolean(addr.isDefault);
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => handleSelectAddress(addr)}
                            className={`w-full flex items-start justify-between p-2 rounded-xl text-left transition-colors cursor-pointer ${
                              isCurrent
                                ? "bg-[#FFF8E1]"
                                : "bg-white hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-[#111925]">{addr.label || "Address"}</span>
                                {addr.isDefault && (
                                  <span className="text-[9px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-bold">
                                    Default
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {addr.addressLine1 || addr.street || addr.address_line}
                              </p>
                              <p className="text-[10px] text-slate-400 font-semibold">
                                {addr.city} {addr.pincode ? `• ${addr.pincode}` : ""}
                              </p>
                            </div>
                            {isCurrent && <Check size={14} className="text-[#111925] shrink-0 mt-0.5" />}
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center">
                        <p className="text-xs font-semibold text-slate-600">No saved addresses yet</p>
                        <Link
                          to="/profile/addresses"
                          onClick={() => setAddressDropdownOpen(false)}
                          className="text-xs text-[#111925] font-black underline mt-1 inline-block"
                        >
                          + Add delivery address
                        </Link>
                      </div>
                    )
                  ) : (
                    <div className="p-3 text-center">
                      <p className="text-xs font-semibold text-slate-600">Log in to view saved addresses</p>
                      <Link
                        to="/login"
                        onClick={() => setAddressDropdownOpen(false)}
                        className="text-xs text-[#111925] font-black underline mt-1 inline-block"
                      >
                        Login to FillCarts
                      </Link>
                    </div>
                  )}
                </div>

                {/* Manual Pincode / City trigger */}
                <div className="p-2.5 bg-slate-50 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAddressDropdownOpen(false);
                      setShowLocationModal(true);
                    }}
                    className="text-xs font-bold text-[#111925] hover:underline cursor-pointer"
                  >
                    Enter pincode or city manually
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Wide Pill Search Bar (Inside Row 1 at >= 1024px) */}
          <div className="hidden lg:flex flex-1 min-w-[220px] max-w-2xl mx-2 lg:mx-5">
            <SearchDropdown
              defaultValue={currentSearchQuery}
              onSearchSubmit={(val) => {
                if (onSearchChange) onSearchChange(val);
                navigate(`/search?q=${encodeURIComponent(val)}`);
              }}
              inputClassName="bg-[#F3F4F6] border border-transparent focus:border-[#FEC201] focus:bg-white rounded-full py-2.5 text-xs sm:text-sm text-[#111925] transition-all"
            />
          </div>

          {/* Right Action Buttons: Auth/Profile + Wishlist + Yellow Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto lg:ml-0">
            {/* Login / Profile Button */}
            {user ? (
              <Link
                to="/profile"
                className="h-9 sm:h-10 flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-3.5 text-xs font-bold bg-[#F4F5F8] hover:bg-[#ECEEF2] border border-[#ECEEF2] text-[#111925] transition-all cursor-pointer shadow-2xs shrink-0"
                title={rawDisplayName || user.email || "View Profile"}
                aria-label={rawDisplayName ? `Profile (${rawDisplayName})` : "User Profile"}
              >
                {user.profile_picture ? (
                  <img
                    src={user.profile_picture}
                    alt={rawDisplayName || "User"}
                    className="w-6 h-6 rounded-full object-cover border border-[#FEC201]"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[#FEC201] text-[#111925] flex items-center justify-center text-[11px] font-black shrink-0">
                    {userInitial}
                  </div>
                )}
                <span className="hidden sm:inline font-extrabold max-w-[120px] truncate">
                  {rawDisplayName || "Profile"}
                </span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-extrabold text-[#111925] bg-[#F4F5F8] hover:bg-[#ECEEF2] border border-[#ECEEF2] transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
                title="Login"
                aria-label="Login"
              >
                <User size={17} className="text-[#111925]" />
                <span className="hidden min-[480px]:inline">Login</span>
              </Link>
            )}

            {/* Wishlist Button: Matching Cart Yellow Rounded Button with count badge */}
            <Link
              to="/wishlist"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] flex items-center justify-center relative transition-all shadow-xs hover:shadow-md cursor-pointer shrink-0"
              title="Wishlist"
              aria-label={`Wishlist, ${wishlistCount} items`}
            >
              <Heart
                size={18}
                className={`text-[#111925] ${wishlistCount > 0 ? "fill-[#111925]" : ""}`}
              />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[16px] sm:min-w-[17px] h-[16px] sm:h-[17px] px-1 rounded-full bg-[#FFF9A4] text-[#171717] text-[10px] font-black flex items-center justify-center shadow-xs border border-black/10">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* Cart Button: Exact Fillcart Yellow Rounded Button with count badge */}
            <Link
              to="/cart"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] flex items-center justify-center relative transition-all shadow-xs hover:shadow-md cursor-pointer shrink-0"
              title="Shopping Cart"
              aria-label={`Cart, ${cartCount} items`}
            >
              <CartIcon size={18} className="text-[#111925]" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 sm:-top-1.5 sm:-right-1.5 min-w-[16px] sm:min-w-[17px] h-[16px] sm:h-[17px] px-1 rounded-full bg-[#FFF9A4] text-[#171717] text-[10px] font-black flex items-center justify-center shadow-xs border border-black/10">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile / Tablet Full-Width Search Bar (< 1024px) */}
        <div className="lg:hidden mt-2 pt-1 border-t border-[#ECEEF2]/70 pb-1">
          <SearchDropdown
            defaultValue={currentSearchQuery}
            onSearchSubmit={(val) => {
              if (onSearchChange) onSearchChange(val);
              navigate(`/search?q=${encodeURIComponent(val)}`);
            }}
            inputClassName="bg-[#F3F4F6] border border-transparent focus:border-[#FEC201] rounded-full py-2 text-xs text-[#111925]"
          />
        </div>
      </div>

      {/* ROW 2: Text Links (All, Grocery, Dairy, Electronics, Stationery, Beauty, + More) */}
      {!shouldHideCategoryNav && (
        <nav className="border-t border-[#ECEEF2] bg-white relative z-40 py-1.5">
        <div className="max-w-[1216px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between overflow-x-auto no-scrollbar lg:overflow-visible">
          <div className="flex items-center gap-2 sm:gap-4 lg:gap-[29px] overflow-x-auto no-scrollbar whitespace-nowrap lg:overflow-visible flex-nowrap">
            {row2Links.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === "/"}
                className={({ isActive }) =>
                  `px-3.5 sm:px-4 py-1.5 rounded-full whitespace-nowrap transition-all relative cursor-pointer text-xs sm:text-sm select-none inline-flex items-center gap-2 ${
                    isActive
                      ? "bg-[#FFF5D9] text-[#101828] font-bold border border-[#FEC201]/40"
                      : "text-[#6B7280] hover:text-[#101828] hover:bg-[#F4F5F8] font-medium border border-transparent"
                  }`
                }
              >
                {link.hasIcon && (
                  <LayoutGrid
                    size={16}
                    strokeWidth={2.2}
                    className="shrink-0 text-current"
                  />
                )}
                <span>{link.label}</span>
              </NavLink>
            ))}

            {/* "More" dropdown trigger with Chevron */}
            <div
              ref={moreMenuRef}
              className="relative shrink-0"
              onMouseEnter={handleMoreMouseEnter}
              onMouseLeave={handleMoreMouseLeave}
            >
              <button
                ref={moreButtonRef}
                type="button"
                onClick={() => {
                  updateMoreCoords();
                  setMoreMenuOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                aria-label="More categories menu"
                className={`px-3 sm:px-3.5 py-1.5 rounded-full flex items-center gap-1 whitespace-nowrap transition-all relative cursor-pointer text-xs sm:text-sm focus:outline-none select-none ${
                  isMoreActive
                    ? "bg-[#FFF6D8] text-[#101828] font-bold border border-[#FEC201]/40"
                    : "text-[#6B7280] hover:text-[#101828] hover:bg-[#F4F5F8] font-medium border border-transparent"
                }`}
              >
                <span>More</span>
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${
                    moreMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Dropdown Menu */}
              {moreMenuOpen && (
                <div
                  ref={moreDropdownRef}
                  role="menu"
                  aria-label="More categories"
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "0.8px solid #E7E8E5",
                    borderRadius: "16px",
                    padding: "8px",
                    boxShadow: "0 8px 24px rgba(16, 24, 40, 0.15)",
                    minWidth: "240px",
                    maxWidth: "calc(100vw - 24px)",
                    ...(isDesktop
                      ? {}
                      : {
                          position: "fixed",
                          top: `${moreCoords?.top ?? 140}px`,
                          right: `${moreCoords?.right ?? 16}px`,
                          left: "auto",
                          zIndex: 9999,
                        }),
                  }}
                  className={`flex flex-col bg-white ${
                    isDesktop
                      ? "absolute right-0 top-full mt-1 z-50"
                      : "animate-fade-in"
                  }`}
                >
                  {moreCategories.map((item, idx) => {
                    const isItemActive =
                      location.pathname === item.to ||
                      location.pathname.startsWith(`${item.to}/`);
                    return (
                      <Link
                        key={item.to}
                        ref={(el) => (moreItemsRef.current[idx] = el)}
                        to={item.to}
                        role="menuitem"
                        tabIndex={0}
                        onClick={() => setMoreMenuOpen(false)}
                        style={{
                          padding: "10px 14px",
                          borderRadius: "10px",
                          fontFamily: "'Manrope', sans-serif",
                          color: "#101828",
                          fontSize: "14px",
                          lineHeight: "20px",
                          fontWeight: 600,
                          backgroundColor: isItemActive ? "#FFF4DA" : "transparent",
                        }}
                        className="transition-colors hover:bg-[#FFF4DA] focus:bg-[#FFF4DA] focus:outline-none text-left select-none"
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      )}

      {/* Manual Location Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-[99999] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl w-full max-w-[calc(100vw-32px)] sm:max-w-md p-5 sm:p-6 shadow-2xl relative text-left animate-scale-up max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowLocationModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-900 transition-colors w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"
              aria-label="Close"
            >
              <X size={16} />
            </button>

            <h3 className="text-lg font-black text-[#111925] mb-1">Enter Delivery Location</h3>
            <p className="text-xs text-slate-500 font-semibold mb-4">
              Enter your city or 6-digit pincode to find fastest local deliveries
            </p>

            <form onSubmit={handleSaveCustomLocation} className="space-y-3">
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">Area / Landmark</label>
                <input
                  type="text"
                  value={customArea}
                  onChange={(e) => setCustomArea(e.target.value)}
                  placeholder="e.g. Vijay Nagar, Sector 12"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#F4F5F8] text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-extrabold text-slate-600 block mb-1">City</label>
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="e.g. Indore"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#F4F5F8] text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-extrabold text-slate-600 block mb-1">Pincode (6 digits)</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={customPincode}
                    onChange={(e) => setCustomPincode(e.target.value)}
                    placeholder="e.g. 452010"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#F4F5F8] text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowLocationModal(false)}
                  className="flex-1 border border-[#ECEEF2] hover:bg-slate-50 text-slate-600 font-extrabold py-2.5 rounded-full text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold py-2.5 rounded-full text-xs transition-colors shadow-sm cursor-pointer"
                >
                  Save Location
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[9999] lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          <div className="fixed inset-y-0 left-0 w-full max-w-xs bg-white shadow-2xl p-6 flex flex-col justify-between z-10 animate-fade-in overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#ECEEF2] mb-6">
                <Logo size="sm" onClick={() => setMobileMenuOpen(false)} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-1 mb-6">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-3 mb-1">
                  Menu
                </div>
                {row2Links.map((link) => (
                  <NavLink
                    key={link.label}
                    to={link.to}
                    end={link.to === "/"}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
                        isActive
                          ? "text-[#101828] font-bold bg-[#FFF8E1]"
                          : "text-[#111925] font-semibold hover:bg-[#F4F5F8]"
                      }`
                    }
                  >
                    <span>{link.label}</span>
                  </NavLink>
                ))}

                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-3 pt-3 mb-1">
                  More Categories
                </div>
                {moreCategories.map((cat) => (
                  <NavLink
                    key={cat.label}
                    to={cat.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
                        isActive
                          ? "text-[#101828] font-bold bg-[#FFF8E1]"
                          : "text-[#111925] font-semibold hover:bg-[#F4F5F8]"
                      }`
                    }
                  >
                    <span>{cat.label}</span>
                  </NavLink>
                ))}
                <Link
                  to="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[#111925] hover:bg-[#F4F5F8] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Heart size={16} className={`text-[#111925] ${wishlistCount > 0 ? "fill-[#111925]" : ""}`} />
                    <span>My Wishlist</span>
                  </div>
                  {wishlistCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#FFF9A4] text-[#171717] border border-black/10">
                      {wishlistCount}
                    </span>
                  )}
                </Link>
                {user ? (
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-[#111925] bg-[#FFF8E1] transition-colors mt-2"
                  >
                    <User size={16} />
                    <span className="truncate">{rawDisplayName || "My Profile & Orders"}</span>
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold text-[#111925] bg-[#FFF8E1] transition-colors mt-2"
                  >
                    <User size={16} />
                    <span>Login / Register</span>
                  </Link>
                )}
              </div>

              <div className="border-t border-[#ECEEF2] pt-4 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-3 mb-1">
                  Partner with us
                </div>
                <a
                  href={VENDOR_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-[#111925] hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Store size={15} />
                    <span>Become a Vendor</span>
                  </span>
                  <ExternalLink size={12} className="text-slate-400" />
                </a>

                <a
                  href={RIDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-[#111925] hover:bg-slate-50 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Bike size={15} />
                    <span>Become a Rider</span>
                  </span>
                  <ExternalLink size={12} className="text-slate-400" />
                </a>
              </div>
            </div>

            <div className="pt-4 border-t border-[#ECEEF2] text-center">
              <p className="text-[11px] text-slate-400 font-semibold">
                Express Grocery Delivery © {new Date().getFullYear()} FillCarts
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
