import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ShoppingBag,
  MapPin,
  FileText,
  User,
  LogOut,
  Lock,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Settings,
  Headphones,
  Loader2,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import { useCart } from "../../lib/context/CartContext.jsx";
import LogoutConfirmModal from "./LogoutConfirmModal.jsx";

export default function ProfileLayout({
  activeTab = "orders",
  pageName = "My Orders",
  children,
}) {
  const { user, loadingUser, logoutUser } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const rawName = (user?.fullName || user?.name || "").trim();
  const emailStr = (user?.email || "").trim();
  const emailHandle = emailStr.includes("@") ? emailStr.split("@")[0].trim() : "";
  const displayName = rawName || emailHandle || "Not added";
  const displayContact = emailStr || (user?.phone || "").trim();
  const showContactLine = Boolean(displayContact) && displayContact !== displayName;
  const userInitial = (() => {
    if (rawName) {
      const parts = rawName.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return parts[0][0].toUpperCase();
    }
    return emailStr ? emailStr[0].toUpperCase() : "U";
  })();

  // Logout modal state
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Mobile-only view toggle: "menu" (vertical list of pages) vs "detail" (left compact menu card + right page details)
  const [showMobileDetail, setShowMobileDetail] = useState(
    () => Boolean(location.state?.mobileDetail)
  );

  useEffect(() => {
    if (location.state?.mobileDetail) {
      setShowMobileDetail(true);
    }
  }, [location.pathname, location.state]);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      if (logoutUser) await logoutUser();
    } catch (e) {
      console.warn("Logout error:", e);
    } finally {
      setIsLoggingOut(false);
      setShowLogoutConfirm(false);
      navigate("/", { replace: true });
    }
  };

  const mobileMenuItems = [
    {
      id: "orders",
      label: "My Orders",
      desc: "Track, view and reorder your orders",
      path: "/profile/orders",
      icon: ShoppingBag,
    },
    {
      id: "returns",
      label: "Returns & Refunds",
      desc: "Check return status and request refund",
      path: "/profile/orders",
      state: { mobileDetail: true, initialFilter: "Cancelled" },
      icon: RotateCcw,
    },
    {
      id: "addresses",
      label: "My Addresses",
      desc: "Saved addresses for faster checkout",
      path: "/profile/addresses",
      icon: MapPin,
    },
    {
      id: "prescriptions",
      label: "My Prescriptions",
      desc: "Upload and manage your prescriptions",
      path: "/profile/prescriptions",
      icon: FileText,
    },
    {
      id: "preferences",
      label: "My Preferences",
      desc: "Notifications, account & more",
      path: "/profile/account",
      icon: Settings,
    },
  ];

  const menuItems = [
    { id: "orders", label: "My Orders", shortLabel: "Orders", path: "/profile/orders", icon: ShoppingBag },
    { id: "addresses", label: "Addresses", shortLabel: "Addresses", path: "/profile/addresses", icon: MapPin },
    { id: "prescriptions", label: "My Prescriptions", shortLabel: "Prescriptions", path: "/profile/prescriptions", icon: FileText },
    { id: "account", label: "Account", shortLabel: "Account", path: "/profile/account", icon: User },
  ];

  if (loadingUser) {
    return (
      <div
        className="bg-[#F6F6F2] min-h-screen text-[#101828] flex flex-col"
        style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
      >
        <Navbar hideCategoryNav />
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Loader2 size={32} className="animate-spin text-[#F5B800] mb-3" />
          <p className="text-sm font-semibold text-[#667085]">Checking your session...</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!user) {
    const redirectTarget = `/login?redirect=${encodeURIComponent(location.pathname)}`;
    return (
      <div
        className="bg-[#F6F6F2] min-h-screen text-[#101828] flex flex-col selection:bg-[#FFE9A8] selection:text-[#101828]"
        style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
      >
        <Navbar hideCategoryNav />
        <main className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 flex items-center justify-center">
          <div className="bg-white border border-[#ECECE6] rounded-[20px] p-8 sm:p-12 text-center max-w-md w-full shadow-xs space-y-4">
            <div className="w-14 h-14 bg-[#FFF4CC] text-[#101828] rounded-full flex items-center justify-center mx-auto border border-[#F5B800]/30">
              <Lock size={24} />
            </div>
            <h1 className="text-xl font-extrabold text-[#101828]">Login Required</h1>
            <p className="text-sm text-[#667085] font-medium">
              Please log in to view your orders, saved addresses, prescriptions, and account details.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Link
                to={redirectTarget}
                className="bg-[#F5B800] hover:bg-[#E0A800] text-[#101828] font-extrabold px-6 py-3 rounded-full text-sm transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Login to Your Account</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/"
                className="border border-[#ECECE6] bg-[#F6F6F2] hover:bg-[#ECECE6] text-[#101828] font-bold px-6 py-3 rounded-full text-sm transition-colors inline-flex items-center justify-center"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div
      className="bg-[#F6F6F2] min-h-screen text-[#101828] flex flex-col selection:bg-[#FFE9A8] selection:text-[#101828]"
      style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
    >
      <Navbar hideCategoryNav />

      <main className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {/* Breadcrumb Navigation (desktop/tablet >=860px only; mobile uses clean header/back button) */}
        <nav
          aria-label="Breadcrumb"
          className="hidden min-[860px]:flex text-[13px] sm:text-[14px] text-[#667085] mb-6 items-center gap-2 font-medium"
        >
          <Link
            to="/"
            className="hover:text-[#101828] transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800] rounded-xs"
          >
            Home
          </Link>
          <span className="text-[#667085]/60" aria-hidden="true">
            /
          </span>
          <Link
            to="/profile/orders"
            className="hover:text-[#101828] transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800] rounded-xs"
          >
            Profile
          </Link>
          <span className="text-[#667085]/60" aria-hidden="true">
            /
          </span>
          <span className="text-[#101828] font-bold" aria-current="page">
            {pageName}
          </span>
        </nav>

        {/* MOBILE-ONLY VIEW (< 860px): App-style My Account menu OR full-width detail page */}
        <div className="min-[860px]:hidden w-full">
          {!showMobileDetail ? (
            <div className="flex flex-col gap-3">
              {/* Mobile Header */}
              <div className="pb-1">
                <h1 className="m-0 text-[26px] leading-[32px] font-extrabold text-[#101828]">
                  My Account
                </h1>
                <p className="m-0 mt-1 text-[13px] leading-[18px] text-[#667085] font-medium">
                  Manage your profile, orders and more
                </p>
              </div>

              {/* 1. Profile Card (tap to edit account details) */}
              <Link
                to="/profile/account"
                state={{ mobileDetail: true }}
                onClick={() => setShowMobileDetail(true)}
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "18px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                }}
                className="flex items-center justify-between gap-3.5 px-4 py-3.5 hover:bg-[#FAFBF9] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {user?.profile_picture ? (
                    <img
                      src={user.profile_picture}
                      alt={displayName}
                      className="w-[56px] h-[56px] rounded-full object-cover border border-[#ECECE6] shrink-0"
                    />
                  ) : (
                    <div
                      style={{
                        backgroundColor: "#F5B800",
                        color: "#101828",
                      }}
                      className="w-[56px] h-[56px] rounded-full flex items-center justify-center text-[20px] font-extrabold shrink-0"
                    >
                      {userInitial}
                    </div>
                  )}

                  <div className="min-w-0">
                    <h2 className="m-0 text-[16px] leading-[22px] font-extrabold text-[#101828] truncate">
                      {displayName}
                    </h2>
                    {showContactLine && (
                      <p className="m-0 mt-0.5 text-[12.5px] leading-[17px] text-[#667085] font-medium truncate">
                        {displayContact}
                      </p>
                    )}
                  </div>
                </div>
                <ChevronRight size={18} className="shrink-0 text-[#475467]" />
              </Link>

              {/* 2. Menu Cards (ONLY: My Orders, Returns & Refunds, My Addresses, My Prescriptions) */}
              <nav aria-label="Profile navigation" className="flex flex-col gap-2.5">
                {mobileMenuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      state={item.state || { mobileDetail: true }}
                      onClick={() => setShowMobileDetail(true)}
                      style={{
                        backgroundColor: "#FFFFFF",
                        border: "1px solid #ECECE6",
                        borderRadius: "16px",
                        boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                      }}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#FAFBF9] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-9 h-9 rounded-[11px] bg-[#F7F6F1] flex items-center justify-center shrink-0">
                          <Icon size={18} strokeWidth={1.9} className="text-[#101828]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14.5px] leading-[20px] font-bold text-[#101828] truncate">
                            {item.label}
                          </div>
                          <div className="text-[12px] leading-[16px] text-[#667085] font-medium truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                      </div>
                      <ChevronRight size={17} className="shrink-0 text-[#475467]" />
                    </Link>
                  );
                })}
              </nav>

              {/* 3. Need Help? Card */}
              <div
                style={{
                  background: "linear-gradient(90deg, #FFF7E0 0%, #FFF2CC 100%)",
                  border: "1px solid #F7E4A6",
                  borderRadius: "16px",
                }}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-[11px] bg-white/80 flex items-center justify-center shrink-0">
                    <Headphones size={18} strokeWidth={1.9} className="text-[#101828]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] leading-[18px] font-extrabold text-[#101828]">
                      Need Help?
                    </div>
                    <div className="text-[11.5px] leading-[15px] text-[#667085] font-medium truncate">
                      Our support team is here for you
                    </div>
                  </div>
                </div>
                <Link
                  to="/contact"
                  className="shrink-0 inline-flex items-center gap-1 bg-white text-[#101828] text-[12px] font-bold px-3.5 py-2 rounded-full border border-[#ECECE6] shadow-xs hover:bg-[#FAFBF9]"
                >
                  <span>Contact Us</span>
                  <ChevronRight size={13} />
                </Link>
              </div>

              {/* 4. Logout Card */}
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "16px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  minHeight: "48px",
                  padding: "0 16px",
                  color: "#B42318",
                  fontSize: "14px",
                  fontWeight: 700,
                }}
                className="w-full flex items-center gap-3 hover:bg-rose-50/40 transition-colors cursor-pointer text-left"
              >
                <LogOut size={18} strokeWidth={1.9} className="shrink-0 text-[#B42318]" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            /* Mobile Detail View: Full-width clean page with back button (no cramped 92px rail) */
            <div className="flex flex-col gap-3.5 w-full">
              <button
                type="button"
                onClick={() => setShowMobileDetail(false)}
                className="self-start inline-flex items-center gap-1.5 text-[13px] font-bold text-[#101828] bg-white border border-[#ECECE6] rounded-full px-3.5 py-1.5 shadow-xs hover:bg-[#F6F6F2] cursor-pointer"
              >
                <ChevronLeft size={16} className="shrink-0" />
                <span>Back to My Account</span>
              </button>

              <section className="w-full min-w-0 flex flex-col gap-3">
                {children}
              </section>
            </div>
          )}
        </div>

        {/* DESKTOP/TABLET VIEW (>= 860px): Single unified left card + right active page panel (Blinkit style) */}
        <div className="hidden min-[860px]:flex flex-row gap-6 items-start">
          {/* UNIFIED LEFT SIDEBAR CARD */}
          <aside
            style={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #ECECE6",
              borderRadius: "20px",
              boxShadow: "0 1px 2px rgba(16,24,40,.04)",
            }}
            className="w-[272px] shrink-0 overflow-hidden sticky top-[88px]"
          >
            {/* Profile Header */}
            <div className="px-5 py-5 flex items-center gap-3.5 border-b border-[#F0F0EA]">
              {user?.profile_picture ? (
                <img
                  src={user.profile_picture}
                  alt={displayName}
                  className="w-[46px] h-[46px] rounded-full object-cover border border-[#ECECE6] shrink-0"
                />
              ) : (
                <div
                  style={{
                    backgroundColor: "#F5B800",
                    color: "#101828",
                  }}
                  className="w-[46px] h-[46px] rounded-full flex items-center justify-center text-[17px] font-extrabold shrink-0"
                >
                  {userInitial}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="m-0 text-[15px] leading-[20px] font-extrabold text-[#101828] truncate">
                  {displayName}
                </h2>
                {showContactLine && (
                  <p className="m-0 mt-0.5 text-[12.5px] leading-[17px] text-[#667085] font-medium truncate">
                    {displayContact}
                  </p>
                )}
              </div>
            </div>

            {/* Menu Items (matches mobile: Orders, Returns & Refunds, Addresses, Prescriptions, Preferences) */}
            <nav aria-label="Profile navigation" className="py-2 flex flex-col">
              {mobileMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  (item.id === "orders" && activeTab === "orders" && location.state?.initialFilter !== "Cancelled") ||
                  (item.id === "returns" && activeTab === "orders" && location.state?.initialFilter === "Cancelled") ||
                  (item.id === "addresses" && activeTab === "addresses") ||
                  (item.id === "prescriptions" && activeTab === "prescriptions") ||
                  (item.id === "preferences" && activeTab === "account");

                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    state={item.state || {}}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-3 px-5 py-3 text-[14px] transition-colors border-b border-[#F4F4EE] last:border-b-0 ${
                      isActive
                        ? "bg-[#FFF4CC]/70 text-[#101828] font-bold"
                        : "text-[#475467] font-medium hover:bg-[#F6F6F2] hover:text-[#101828]"
                    } focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-inset`}
                  >
                    <Icon
                      size={18}
                      strokeWidth={1.85}
                      className={`shrink-0 ${isActive ? "text-[#101828]" : "text-[#667085]"}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Logout Row */}
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full flex items-center gap-3 px-5 py-3.5 text-[14px] font-bold text-[#B42318] border-t border-[#F0F0EA] hover:bg-rose-50/40 transition-colors cursor-pointer text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#B42318] focus-visible:ring-inset"
            >
              <LogOut size={18} strokeWidth={1.9} className="shrink-0 text-[#B42318]" />
              <span>Logout</span>
            </button>
          </aside>

          {/* RIGHT COLUMN: Active Page Panel */}
          <section className="flex-1 min-w-0 w-full flex flex-col gap-4">
            {children}
          </section>
        </div>
      </main>

      {/* Logout confirmation modal */}
      <LogoutConfirmModal
        isOpen={showLogoutConfirm}
        isLoggingOut={isLoggingOut}
        onCancel={() => setShowLogoutConfirm(false)}
        onConfirm={handleConfirmLogout}
      />

      <Footer />
    </div>
  );
}
