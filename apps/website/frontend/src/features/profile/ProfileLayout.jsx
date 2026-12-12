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
        <Navbar />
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
        <Navbar />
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
      <Navbar />

      <main className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1">
        {/* Breadcrumb Navigation: 13-14px, #667085, current page #101828 */}
        <nav
          aria-label="Breadcrumb"
          className="text-[13px] sm:text-[14px] text-[#667085] mb-6 flex items-center gap-2 font-medium"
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

        {/* MOBILE-ONLY VIEW (< 860px): either stacked vertical menu card OR left compact card + right detail card */}
        <div className="min-[860px]:hidden w-full">
          {!showMobileDetail ? (
            <div className="flex flex-col gap-4">
              {/* 1. Profile card */}
              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "20px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  padding: "24px 20px",
                }}
                className="flex flex-col items-center text-center"
              >
                {user?.profile_picture ? (
                  <img
                    src={user.profile_picture}
                    alt={displayName}
                    className="w-[72px] h-[72px] rounded-full object-cover border border-[#ECECE6]"
                  />
                ) : (
                  <div
                    style={{
                      backgroundColor: "#F5B800",
                      color: "#101828",
                      width: "72px",
                      height: "72px",
                      borderRadius: "999px",
                      fontSize: "26px",
                      fontWeight: 800,
                    }}
                    className="flex items-center justify-center shrink-0"
                  >
                    {userInitial}
                  </div>
                )}

                <h2
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#101828",
                    marginTop: "12px",
                  }}
                  className="truncate w-full m-0"
                >
                  {displayName}
                </h2>

                {showContactLine && (
                  <p
                    style={{
                      fontSize: "14px",
                      color: "#667085",
                      fontWeight: 500,
                      marginTop: "4px",
                    }}
                    className="truncate w-full m-0"
                  >
                    {displayContact}
                  </p>
                )}
              </div>

              {/* 2. Vertical stacked Menu card (no horizontal scroll) */}
              <div
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "20px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  padding: "18px 14px",
                }}
                className="flex flex-col"
              >
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#667085",
                    marginBottom: "8px",
                    paddingLeft: "8px",
                  }}
                  className="uppercase"
                >
                  MY ACCOUNT
                </div>

                <nav aria-label="Profile navigation" className="flex flex-col gap-1">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;

                    return (
                      <Link
                        key={item.id}
                        to={item.path}
                        state={{ mobileDetail: true }}
                        onClick={() => setShowMobileDetail(true)}
                        style={{
                          minHeight: "48px",
                          borderRadius: "12px",
                          backgroundColor: isActive ? "#FFF4CC" : "transparent",
                          color: "#101828",
                          fontSize: "14px",
                          fontWeight: isActive ? 700 : 600,
                          padding: "0 12px",
                        }}
                        className="flex items-center justify-between gap-3 transition-colors hover:bg-[#F6F6F2] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800]"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            size={18}
                            strokeWidth={1.8}
                            style={{ color: isActive ? "#101828" : "#667085" }}
                            className="shrink-0"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <ChevronRight size={16} className="shrink-0 text-[#98A2B3]" />
                      </Link>
                    );
                  })}
                </nav>
              </div>

              {/* 3. Logout card */}
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "20px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  minHeight: "52px",
                  padding: "0 20px",
                  color: "#B42318",
                  fontSize: "15px",
                  fontWeight: 700,
                }}
                className="w-full flex items-center gap-3 hover:bg-rose-50/40 transition-colors cursor-pointer text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#B42318]"
              >
                <LogOut size={20} strokeWidth={1.8} className="shrink-0 text-[#B42318]" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            /* Mobile Detail Split View: compact left card (all pages) + right page detail card */
            <div className="flex flex-row gap-2.5 items-start w-full">
              {/* Compact Left Card */}
              <aside
                style={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #ECECE6",
                  borderRadius: "16px",
                  boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  padding: "10px 6px",
                }}
                className="w-[92px] shrink-0 flex flex-col gap-1 sticky top-[88px]"
              >
                <button
                  type="button"
                  onClick={() => setShowMobileDetail(false)}
                  className="flex items-center justify-center gap-0.5 py-1.5 px-1 rounded-[10px] text-[11px] font-bold text-[#667085] hover:bg-[#F6F6F2] cursor-pointer mb-1"
                  aria-label="Back to My Account menu"
                >
                  <ChevronLeft size={14} className="shrink-0" />
                  <span>Menu</span>
                </button>

                <nav aria-label="Profile pages" className="flex flex-col gap-1">
                  {menuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;

                    return (
                      <Link
                        key={item.id}
                        to={item.path}
                        state={{ mobileDetail: true }}
                        aria-current={isActive ? "page" : undefined}
                        style={{
                          backgroundColor: isActive ? "#FFF4CC" : "transparent",
                          color: isActive ? "#101828" : "#475467",
                          borderRadius: "10px",
                        }}
                        className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 text-center transition-colors hover:bg-[#F6F6F2]"
                      >
                        <Icon
                          size={17}
                          strokeWidth={1.9}
                          style={{ color: isActive ? "#101828" : "#667085" }}
                          className="shrink-0"
                        />
                        <span className={`text-[10px] leading-[12px] break-words w-full ${isActive ? "font-bold" : "font-semibold"}`}>
                          {item.shortLabel}
                        </span>
                      </Link>
                    );
                  })}
                </nav>

                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="mt-1 pt-2 border-t border-[#ECECE6] flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-[10px] text-[#B42318] hover:bg-rose-50/40 cursor-pointer"
                  aria-label="Logout"
                >
                  <LogOut size={16} strokeWidth={1.9} className="shrink-0" />
                  <span className="text-[10px] leading-[12px] font-bold">Logout</span>
                </button>
              </aside>

              {/* Right Detail Card */}
              <section className="flex-1 min-w-0 flex flex-col gap-3">
                {children}
              </section>
            </div>
          )}
        </div>

        {/* DESKTOP/TABLET VIEW (>= 860px): EXACT ORIGINAL TWO-COLUMN LAYOUT (UNCHANGED) */}
        <div className="hidden min-[860px]:flex flex-row gap-6 items-start">
          {/* LEFT COLUMN: THREE SEPARATE CARDS with 16px gap */}
          <aside className="w-[288px] shrink-0 flex flex-col gap-4">
            {/* 1. Profile card */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #ECECE6",
                borderRadius: "20px",
                boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                padding: "24px 20px",
              }}
              className="flex flex-col items-center text-center"
            >
              {/* Centered 72px yellow circle avatar */}
              {user?.profile_picture ? (
                <img
                  src={user.profile_picture}
                  alt={displayName}
                  className="w-[72px] h-[72px] rounded-full object-cover border border-[#ECECE6]"
                />
              ) : (
                <div
                  style={{
                    backgroundColor: "#F5B800",
                    color: "#101828",
                    width: "72px",
                    height: "72px",
                    borderRadius: "999px",
                    fontSize: "26px",
                    fontWeight: 800,
                  }}
                  className="flex items-center justify-center shrink-0"
                >
                  {userInitial}
                </div>
              )}

              {/* Name: 18px, 800 */}
              <h2
                style={{
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#101828",
                  marginTop: "12px",
                }}
                className="truncate w-full m-0"
              >
                {displayName}
              </h2>

              {/* Email / Contact: 14px, #667085 */}
              {showContactLine && (
                <p
                  style={{
                    fontSize: "14px",
                    color: "#667085",
                    fontWeight: 500,
                    marginTop: "4px",
                  }}
                  className="truncate w-full m-0"
                >
                  {displayContact}
                </p>
              )}
            </div>

            {/* 2. Menu card */}
            <div
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #ECECE6",
                borderRadius: "20px",
                boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                padding: "20px 16px",
              }}
              className="flex flex-col"
            >
              {/* Label: MY ACCOUNT (12px, 700, letter-spacing .08em, #667085) */}
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: "#667085",
                  marginBottom: "8px",
                  paddingLeft: "8px",
                }}
                className="uppercase"
              >
                MY ACCOUNT
              </div>

              {/* Menu items list (horizontally scrollable on mobile/tablet <860px, vertical on desktop) */}
              <nav aria-label="Profile navigation" className="flex flex-row min-[860px]:flex-col gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      aria-current={isActive ? "page" : undefined}
                      style={{
                        minHeight: "44px",
                        borderRadius: "12px",
                        backgroundColor: isActive ? "#FFF4CC" : "transparent",
                        color: isActive ? "#101828" : "#475467",
                        fontSize: "14px",
                        fontWeight: isActive ? 700 : 600,
                        padding: "0 14px",
                      }}
                      className={`flex items-center gap-2.5 sm:gap-3 transition-colors whitespace-nowrap shrink-0 min-[860px]:shrink ${
                        isActive
                          ? ""
                          : "hover:bg-[#F6F6F2] hover:text-[#101828]"
                      } focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800] focus-visible:ring-offset-2`}
                    >
                      <Icon
                        size={18}
                        strokeWidth={1.8}
                        style={{
                          color: isActive ? "#101828" : "#667085",
                        }}
                        className="shrink-0"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* 3. Logout card */}
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              style={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #ECECE6",
                borderRadius: "20px",
                boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                minHeight: "52px",
                padding: "0 20px",
                color: "#B42318",
                fontSize: "15px",
                fontWeight: 700,
              }}
              className="w-full flex items-center gap-3 hover:bg-rose-50/40 transition-colors cursor-pointer text-left focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#B42318] focus-visible:ring-offset-2"
            >
              <LogOut size={20} strokeWidth={1.8} className="shrink-0 text-[#B42318]" />
              <span>Logout</span>
            </button>
          </aside>

          {/* RIGHT COLUMN: 1fr */}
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
