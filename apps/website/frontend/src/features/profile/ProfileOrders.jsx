import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ShoppingBag,
  AlertCircle,
  Loader2,
  RefreshCw,
  X,
  Check,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import ProfileLayout from "./ProfileLayout.jsx";
import { useCart } from "../../lib/context/CartContext.jsx";
import customerService, { mapOrderStatus } from "../../services/customerService.js";
import { normalizeProductImageUrl } from "../../services/catalogService.js";

export default function ProfileOrders() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loadingUser, refreshCart } = useCart();
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState(
    () => location.state?.initialFilter || "All"
  );

  useEffect(() => {
    if (location.state?.initialFilter) {
      setOrderFilter(location.state.initialFilter);
    }
  }, [location.state]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderError, setOrderError] = useState("");
  const [selectedOrderDetails, setSelectedOrderDetails] = useState(null);
  const [trackingData, setTrackingData] = useState(null);
  const [loadingTracking, setLoadingTracking] = useState(false);
  const [isReorderingId, setIsReorderingId] = useState(null);
  const [isCancellingId, setIsCancellingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [brokenImages, setBrokenImages] = useState({});

  const showActionMessage = (msg) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(""), 4000);
  };

  const fetchOrders = async () => {
    if (loadingUser) return;
    if (!user) {
      setOrders([]);
      setLoadingOrders(false);
      return;
    }
    setLoadingOrders(true);
    setOrderError("");
    try {
      const res = await customerService.getOrders({ page: 1, limit: 20 });
      setOrders(res?.orders || []);
    } catch (err) {
      if (err?.status !== 401 && err?.response?.status !== 401) {
        setOrderError(err?.message || "Unable to load your orders. Please try again.");
      }
      setOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!loadingUser) {
      fetchOrders();
    }
  }, [user, loadingUser]);

  const handleOpenDetails = async (order) => {
    setSelectedOrderDetails(order);
    setTrackingData(null);
    setLoadingTracking(true);
    try {
      const track = await customerService.trackOrder(order.id || order.orderId);
      setTrackingData(track);
    } catch (err) {
      console.warn("Could not fetch order tracking timeline:", err);
    } finally {
      setLoadingTracking(false);
    }
  };

  const handleReorder = async (order) => {
    const orderIdentifier = order.id || order.orderId;
    if (!orderIdentifier) return;
    setIsReorderingId(order.id || order.orderId);

    try {
      const result = await customerService.reorder(orderIdentifier);
      if (typeof refreshCart === "function") {
        await refreshCart();
      }
      showActionMessage(result?.message || "Order items re-added to your cart!");
      navigate("/cart");
    } catch (err) {
      console.error("Reorder failed:", err);
      showActionMessage(err?.message || "Failed to reorder. Items may be out of stock.");
    } finally {
      setIsReorderingId(null);
    }
  };

  const handleCancelOrder = async (order, reason = "Cancelled by customer") => {
    const orderIdentifier = order.id || order.orderId;
    if (!orderIdentifier) return;
    if (!window.confirm("Are you sure you want to cancel this order?")) return;

    setIsCancellingId(orderIdentifier);
    try {
      await customerService.cancelOrder(orderIdentifier, reason);
      showActionMessage("Order cancelled successfully.");
      if (selectedOrderDetails && (selectedOrderDetails.id === orderIdentifier || selectedOrderDetails.orderId === orderIdentifier)) {
        setSelectedOrderDetails(null);
      }
      await fetchOrders();
    } catch (err) {
      console.error("Cancel order failed:", err);
      showActionMessage(err?.message || "Failed to cancel order.");
    } finally {
      setIsCancellingId(null);
    }
  };

  // Filter orders according to tab
  const filteredOrders = orders.filter((order) => {
    const status = String(order.status || "").toUpperCase();
    if (orderFilter === "All") return true;
    if (orderFilter === "Ongoing") {
      return ["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "PAYMENT_PENDING"].includes(status);
    }
    if (orderFilter === "Delivered") return status === "DELIVERED";
    if (orderFilter === "Cancelled") return status === "CANCELLED";
    return true;
  });

  return (
    <ProfileLayout activeTab="orders" pageName="My Orders">
      {/* 1. Header Card */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #ECECE6",
          borderRadius: "20px",
          boxShadow: "0 1px 2px rgba(16,24,40,.04)",
        }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 md:gap-4 p-4 sm:p-5 md:px-[28px] md:py-[24px] w-full overflow-hidden"
      >
        <div className="min-w-0">
          <h1
            style={{
              fontWeight: 800,
              color: "#101828",
            }}
            className="m-0 text-[22px] leading-[28px] sm:text-[26px] sm:leading-[32px] md:text-[30px] md:leading-[36px]"
          >
            My Orders
          </h1>
          <p
            style={{
              color: "#667085",
              marginTop: "4px",
            }}
            className="m-0 text-[13px] leading-[18px] md:text-[15px] md:leading-[22px]"
          >
            Track ongoing orders and reorder your favorites.
          </p>
        </div>

        {/* Pill switch tabs: single horizontal line on mobile and desktop */}
        <div
          role="tablist"
          aria-label="Order status filter"
          style={{
            backgroundColor: "#F2F2EC",
            padding: "3px",
          }}
          className="flex flex-nowrap items-center justify-between gap-0.5 sm:gap-1 w-full sm:w-auto max-w-full rounded-full self-start md:self-auto"
        >
          {["All", "Ongoing", "Delivered", "Cancelled"].map((tabLabel) => {
            const isSelected = orderFilter === tabLabel;
            return (
              <button
                key={tabLabel}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => setOrderFilter(tabLabel)}
                style={{
                  backgroundColor: isSelected ? "#101828" : "transparent",
                  color: isSelected ? "#FFFFFF" : "#475467",
                  borderRadius: "999px",
                  fontWeight: isSelected ? 700 : 600,
                }}
                className={`flex-1 sm:flex-initial transition-colors cursor-pointer whitespace-nowrap px-1.5 sm:px-3 md:px-4 py-1 sm:py-1.5 text-[9.5px] min-[375px]:text-[10.5px] sm:text-[12px] md:text-[13px] text-center ${
                  isSelected ? "shadow-xs" : "hover:text-[#101828]"
                } focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#F5B800]`}
              >
                {tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Skeleton */}
      {(loadingUser || loadingOrders) && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #ECECE6",
            borderRadius: "20px",
            padding: "32px",
          }}
          className="flex flex-col items-center justify-center gap-3"
        >
          <Loader2 size={30} className="animate-spin text-[#F5B800]" />
          <p style={{ fontSize: "14px", color: "#667085", fontWeight: 600 }}>
            Loading your orders...
          </p>
        </div>
      )}

      {/* Error State Card */}
      {!loadingUser && !loadingOrders && orderError && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #FECDCA",
            borderRadius: "20px",
            padding: "32px 24px",
          }}
          className="text-center flex flex-col items-center justify-center gap-3"
        >
          <AlertCircle size={28} className="text-[#B42318]" />
          <p className="m-0 text-sm font-semibold text-[#B42318]">{orderError}</p>
          <button
            type="button"
            onClick={fetchOrders}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5B800] text-[#101828] text-xs font-bold cursor-pointer hover:brightness-105"
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      )}

      {/* Empty State Card */}
      {!loadingUser && !loadingOrders && !orderError && filteredOrders.length === 0 && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #ECECE6",
            borderRadius: "20px",
            boxShadow: "0 1px 2px rgba(16,24,40,.04)",
            padding: "48px 24px",
          }}
          className="text-center flex flex-col items-center justify-center"
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "999px",
              backgroundColor: "#FFF4CC",
              color: "#101828",
            }}
            className="flex items-center justify-center mb-4"
          >
            <ShoppingBag size={26} />
          </div>
          <h3
            style={{
              fontSize: "20px",
              fontWeight: 800,
              color: "#101828",
              marginBottom: "6px",
            }}
            className="m-0"
          >
            No orders yet
          </h3>
          <p
            style={{
              fontSize: "14px",
              color: "#667085",
              maxWidth: "380px",
              marginBottom: "24px",
              lineHeight: "22px",
            }}
            className="m-0"
          >
            When you order groceries or essentials from local stores, they will appear here so you can track delivery and reorder anytime.
          </p>
          <Link
            to="/"
            style={{
              height: "44px",
              borderRadius: "999px",
              backgroundColor: "#F5B800",
              color: "#101828",
              padding: "0 24px",
              fontSize: "14px",
              fontWeight: 700,
            }}
            className="hover:brightness-105 transition-all shadow-xs inline-flex items-center gap-2"
          >
            <span>Start shopping</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      )}

      {/* Orders List */}
      {!loadingUser && !loadingOrders && !orderError && filteredOrders.length > 0 && (
        <div className="flex flex-col gap-4">
          {filteredOrders.map((order) => {
            const statusUpper = String(order.status || "").toUpperCase();
            const statusInfo = mapOrderStatus(order.status);
            const isOngoing = statusInfo.isOngoing;
            const isDelivered = statusUpper === "DELIVERED";
            const isCancelled = statusUpper === "CANCELLED";
            const isPaymentPending = statusUpper === "PAYMENT_PENDING";

            const progressStep = statusInfo.step;
            const formattedDate = order.createdAt
              ? new Date(order.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "Recent order";

            return (
              <React.Fragment key={order.id || order.orderId}>
                {/* MOBILE-ONLY BLINKIT-STYLE COMPACT ORDER ROW (< 860px): tap card to open full order details */}
                <button
                  type="button"
                  onClick={() => handleOpenDetails(order)}
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #ECECE6",
                    borderRadius: "16px",
                    boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  }}
                  className="min-[860px]:hidden w-full text-left p-3.5 flex flex-col gap-3 hover:bg-[#FAFBF9] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-3 w-full">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 ${
                          isDelivered
                            ? "bg-[#E6F4EA] text-[#087B1C]"
                            : isCancelled
                            ? "bg-[#FEECEC] text-[#B42318]"
                            : "bg-[#FFF4CC] text-[#936D00]"
                        }`}
                      >
                        {isDelivered ? (
                          <Check size={20} strokeWidth={2.5} />
                        ) : isCancelled ? (
                          <X size={19} strokeWidth={2.5} />
                        ) : (
                          <Clock size={18} strokeWidth={2.2} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14.5px] leading-[19px] font-extrabold text-[#101828] truncate">
                          {statusInfo.label} · #{order.orderNumber || order.orderId || order.id}
                        </div>
                        <div className="text-[12px] leading-[16px] text-[#667085] font-medium mt-0.5 truncate">
                          ₹{order.total} • {formattedDate}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={17} className="shrink-0 text-[#475467]" />
                  </div>

                  {/* Product Thumbnails Strip */}
                  {order.items && order.items.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar w-full">
                      {order.items.slice(0, 5).map((item, idx) => {
                        const itemName = item.name || item.nameSnapshot || "Item";
                        const itemImage = normalizeProductImageUrl(
                          item.image || item.imageSnapshot || item.primaryImageUrl || ""
                        );
                        const imgKey = `mob-${order.id || order.orderId}-${item.id || idx}`;
                        const hasValidImage = Boolean(itemImage) && !brokenImages[imgKey];
                        return (
                          <div
                            key={item.id || idx}
                            className="w-14 h-14 rounded-[12px] border border-[#ECECE6] bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden"
                          >
                            {hasValidImage ? (
                              <img
                                src={itemImage}
                                alt={itemName}
                                className="w-full h-full object-contain rounded-[8px]"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                                }
                              />
                            ) : (
                              <span className="text-[11px] font-bold text-[#667085]">
                                {itemName.slice(0, 2).toUpperCase() || "FC"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {order.items.length > 5 && (
                        <div className="w-14 h-14 rounded-[12px] border border-[#ECECE6] bg-[#F2F2EC] text-[#475467] text-[12px] font-bold flex items-center justify-center shrink-0">
                          +{order.items.length - 5}
                        </div>
                      )}
                    </div>
                  )}
                </button>

                {/* DESKTOP/TABLET ORDER CARD (>= 860px): unchanged */}
                <article
                  style={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #ECECE6",
                    borderRadius: "20px",
                    boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                  }}
                  className="hidden min-[860px]:flex flex-col gap-3 sm:gap-4 p-3.5 sm:p-5 md:px-[28px] md:py-[24px] w-full overflow-hidden"
                >
                {/* Row 1: Order #<id> + Date/Store + Status pill */}
                <div className="flex items-start justify-between gap-2 sm:gap-4 flex-wrap">
                  <div className="min-w-0">
                    <h2
                      style={{
                        fontWeight: 800,
                        color: "#101828",
                      }}
                      className="m-0 text-[13px] leading-[18px] sm:text-[15px] md:text-[16px] md:leading-tight whitespace-nowrap"
                    >
                      Order #{order.orderNumber || order.orderId || order.id}
                    </h2>
                    <p
                      style={{
                        color: "#667085",
                        marginTop: "2px",
                      }}
                      className="m-0 text-[11px] leading-[15px] sm:text-[12px] md:text-[13px]"
                    >
                      {formattedDate}
                      {order.vendorName ? ` · ${order.vendorName}` : ""}
                    </p>
                  </div>

                  {/* Status Pill (rounded-full, responsive sizing) */}
                  <span
                    style={{
                      fontWeight: 700,
                      borderRadius: "999px",
                      backgroundColor: statusInfo.bg,
                      color: statusInfo.color,
                    }}
                    className="inline-flex items-center gap-1 sm:gap-1.5 shrink-0 text-[10px] sm:text-[11px] md:text-[12px] px-2 py-0.5 md:px-3 md:py-[3px]"
                  >
                    {isOngoing && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#7A5A00] animate-pulse" />
                    )}
                    {statusInfo.label}
                  </span>
                </div>

                {/* Ongoing Orders: 4-step progress line (Placed, Packed, On the way, Delivered) */}
                {isOngoing && (
                  <div className="w-full my-0.5 py-1 sm:my-1 sm:py-2">
                    <div className="flex items-start justify-between relative">
                      {/* Background track aligned strictly to circle centers */}
                      <div className="absolute top-[10px] sm:top-[14px] left-[12.5%] right-[12.5%] h-[2px] sm:h-[3px] bg-[#E4E4DC] -z-0" />
                      {/* Progress track */}
                      <div
                        className="absolute top-[10px] sm:top-[14px] left-[12.5%] h-[2px] sm:h-[3px] bg-[#F5B800] transition-all duration-300 -z-0"
                        style={{
                          width:
                            progressStep === 0
                              ? "0%"
                              : progressStep === 1
                              ? "25%"
                              : progressStep === 2
                              ? "50%"
                              : "75%",
                        }}
                      />

                      {[
                        { label: "Placed", index: 0 },
                        { label: "Packed", index: 1 },
                        { label: "On the way", index: 2 },
                        { label: "Delivered", index: 3 },
                      ].map((st) => {
                        const isCompleted = progressStep > st.index;
                        const isCurrent = progressStep === st.index;

                        return (
                          <div
                            key={st.label}
                            className="flex-1 min-w-0 flex flex-col items-center relative z-10 px-0.5"
                          >
                            <div
                              style={{
                                backgroundColor:
                                  isCompleted || isCurrent ? "#F5B800" : "#E4E4DC",
                                color: "#101828",
                              }}
                              className={`w-5 h-5 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[9px] sm:text-[11px] font-extrabold transition-all shrink-0 ${
                                isCurrent ? "ring-2 sm:ring-4 ring-[#FFF4CC]" : ""
                              }`}
                            >
                              {isCompleted ? "✓" : st.index + 1}
                            </div>
                            <span
                              style={{
                                fontWeight: 600,
                                color: isCurrent || isCompleted ? "#101828" : "#667085",
                              }}
                              className="mt-1 sm:mt-1.5 text-[9px] leading-[11px] sm:text-[11px] md:text-[12px] text-center break-words"
                            >
                              {st.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Row 2: Item tiles + item names text (side-by-side even on narrow mobile) */}
                <div className="flex items-center gap-2.5 sm:gap-3.5 flex-nowrap w-full min-w-0">
                  {order.items && order.items.length > 0 ? (
                    <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 shrink-0 max-w-[46%] sm:max-w-none">
                      {order.items.slice(0, 4).map((item, idx) => {
                        const itemName = item.name || item.nameSnapshot || "Item";
                        const itemImage = normalizeProductImageUrl(
                          item.image || item.imageSnapshot || item.primaryImageUrl || ""
                        );
                        const imgKey = `${order.id || order.orderId}-${item.id || idx}`;
                        const hasValidImage = Boolean(itemImage) && !brokenImages[imgKey];

                        return (
                          <div
                            key={item.id || idx}
                            style={{
                              border: "1px solid #ECECE6",
                              backgroundColor: "#F4F5F8",
                            }}
                            className="w-11 h-11 sm:w-14 sm:h-14 rounded-[10px] sm:rounded-[12px] relative overflow-hidden flex items-center justify-center shrink-0"
                            title={`${itemName} (x${item.quantity || 1})`}
                          >
                            {hasValidImage ? (
                              <img
                                src={itemImage}
                                alt={itemName}
                                className="w-full h-full object-cover"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [imgKey]: true }))
                                }
                              />
                            ) : (
                              <span className="text-[10px] sm:text-xs font-bold text-[#667085]">
                                {itemName.slice(0, 2).toUpperCase() || "FC"}
                              </span>
                            )}
                            {(item.quantity || 1) > 1 && (
                              <span
                                style={{
                                  backgroundColor: "#101828",
                                  color: "#FFFFFF",
                                  fontWeight: 700,
                                  borderRadius: "999px",
                                  padding: "1px 4px",
                                }}
                                className="absolute bottom-0.5 right-0.5 sm:bottom-1 sm:right-1 text-[9px] sm:text-[10px] leading-tight"
                              >
                                x{item.quantity}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {order.items.length > 4 && (
                        <div
                          style={{
                            border: "1px solid #ECECE6",
                            backgroundColor: "#F2F2EC",
                            color: "#475467",
                            fontWeight: 700,
                          }}
                          className="w-11 h-11 sm:w-14 sm:h-14 rounded-[10px] sm:rounded-[12px] text-[10px] sm:text-[12px] flex items-center justify-center shrink-0"
                        >
                          +{order.items.length - 4}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        border: "1px solid #ECECE6",
                        backgroundColor: "#F4F5F8",
                      }}
                      className="w-11 h-11 sm:w-14 sm:h-14 rounded-[10px] sm:rounded-[12px] flex items-center justify-center shrink-0 text-[10px] sm:text-xs font-bold text-[#667085]"
                    >
                      FC
                    </div>
                  )}

                  {/* Item names summary */}
                  <div className="flex-1 min-w-0">
                    <p
                      style={{
                        fontWeight: 600,
                        color: "#101828",
                      }}
                      className="m-0 line-clamp-2 text-[12.5px] leading-[17px] sm:text-[14px] sm:leading-[20px]"
                    >
                      {(() => {
                        const itemsList = Array.isArray(order.items) ? order.items : [];
                        const firstName =
                          itemsList[0]?.name || itemsList[0]?.nameSnapshot || "";
                        if (itemsList.length > 1 && firstName) {
                          return `${firstName} + ${itemsList.length - 1} more`;
                        }
                        if (firstName) return firstName;
                        return order.itemSummary || "Order items unavailable";
                      })()}
                    </p>
                    <p
                      style={{
                        color: "#667085",
                        marginTop: "2px",
                      }}
                      className="m-0 text-[11px] sm:text-[12px]"
                    >
                      {order.items?.length || 0}{" "}
                      {(order.items?.length || 0) === 1 ? "item" : "items"}
                    </p>
                  </div>
                </div>

                {/* Footer (border-top 1px #ECECE6): Total on left, buttons on right */}
                <div
                  style={{
                    borderTop: "1px solid #ECECE6",
                  }}
                  className="pt-3 sm:pt-4 mt-0.5 sm:mt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                >
                  {/* Left: Total or refund note */}
                  <div>
                    {isCancelled ? (
                      <span
                        style={{
                          fontWeight: 600,
                          color: "#667085",
                        }}
                        className="text-[11px] sm:text-[13px]"
                      >
                        Refund processed to original payment method
                      </span>
                    ) : (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[11.5px] sm:text-[13px] text-[#667085] font-medium">
                          Total
                        </span>
                        <span
                          style={{
                            fontWeight: 800,
                            color: "#101828",
                          }}
                          className="text-[14px] sm:text-[16px]"
                        >
                          ₹{order.total}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right buttons: compact side-by-side pills on mobile, standard on desktop */}
                  <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap w-full sm:w-auto">
                    {isPaymentPending && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order, "Cancelled by customer before payment")}
                        disabled={isCancellingId === (order.id || order.orderId)}
                        style={{
                          borderRadius: "999px",
                          border: "1px solid #FECDCA",
                          backgroundColor: "#FFFFFF",
                          color: "#B42318",
                          fontWeight: 600,
                        }}
                        className="h-[34px] sm:h-[40px] md:h-[44px] px-3 sm:px-4 text-[11.5px] sm:text-[13px] flex-1 sm:flex-initial whitespace-nowrap hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isCancellingId === (order.id || order.orderId) ? "Cancelling..." : "Cancel"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleOpenDetails(order)}
                      style={{
                        borderRadius: "999px",
                        border: "1px solid #D0D5DD",
                        backgroundColor: "#FFFFFF",
                        color: "#101828",
                        fontWeight: 600,
                      }}
                      className="h-[34px] sm:h-[40px] md:h-[44px] px-2.5 sm:px-4 md:px-5 text-[11.5px] sm:text-[13px] md:text-[14px] flex-1 sm:flex-initial whitespace-nowrap hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      View details
                    </button>

                    {isOngoing ? (
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(order)}
                        style={{
                          borderRadius: "999px",
                          backgroundColor: "#F5B800",
                          color: "#101828",
                          fontWeight: 700,
                        }}
                        className="h-[34px] sm:h-[40px] md:h-[44px] px-2.5 sm:px-4 md:px-5 text-[11.5px] sm:text-[13px] md:text-[14px] flex-1 sm:flex-initial whitespace-nowrap hover:brightness-105 transition-all shadow-xs cursor-pointer"
                      >
                        Track order
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        disabled={isReorderingId === (order.id || order.orderId)}
                        style={{
                          borderRadius: "999px",
                          backgroundColor: "#F5B800",
                          color: "#101828",
                          fontWeight: 700,
                        }}
                        className="h-[34px] sm:h-[40px] md:h-[44px] px-2.5 sm:px-4 md:px-5 text-[11.5px] sm:text-[13px] md:text-[14px] flex-1 sm:flex-initial whitespace-nowrap hover:brightness-105 transition-all shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {isReorderingId === (order.id || order.orderId) ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : null}
                        <span>Reorder</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Action Notification Toast */}
      {actionMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[99999] px-5 py-3 rounded-2xl bg-[#0B2616] text-emerald-50 text-xs font-bold shadow-md">
          {actionMessage}
        </div>
      )}

      {/* ORDER DETAIL & TRACKING MODAL */}
      {selectedOrderDetails && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[99999] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-[20px] w-full max-w-[calc(100vw-32px)] sm:max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-7 shadow-xl relative text-left border border-[#ECECE6]">
            <button
              onClick={() => setSelectedOrderDetails(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-900 transition-colors w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={16} />
            </button>

            <div className="pb-4 border-b border-[#ECECE6] mb-4">
              {selectedOrderDetails.vendorName && (
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#936D00]">
                  {selectedOrderDetails.vendorName}
                </span>
              )}
              <h2 className="text-xl font-extrabold text-[#101828] mt-0.5">
                Order #{selectedOrderDetails.orderNumber || selectedOrderDetails.orderId || selectedOrderDetails.id}
              </h2>
              <p className="text-xs text-[#667085] font-medium">
                Placed on {new Date(selectedOrderDetails.createdAt).toLocaleString("en-IN")}
                {selectedOrderDetails.paymentMethod ? ` · ${selectedOrderDetails.paymentMethod} (${selectedOrderDetails.paymentStatus || "PENDING"})` : ""}
              </p>
              <div className="mt-2">
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    borderRadius: "999px",
                    padding: "3px 12px",
                    backgroundColor: mapOrderStatus(selectedOrderDetails.status).bg,
                    color: mapOrderStatus(selectedOrderDetails.status).color,
                  }}
                  className="inline-flex items-center gap-1.5"
                >
                  {mapOrderStatus(selectedOrderDetails.status).label}
                </span>
              </div>
            </div>

            {/* Tracking Timeline */}
            <div className="mb-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085] mb-2">
                Tracking Status
              </h4>
              {loadingTracking ? (
                <div className="p-4 bg-[#F8FAFC] rounded-[14px] border border-[#ECECE6] text-center text-xs text-[#667085]">
                  <Loader2 size={16} className="animate-spin text-[#F5B800] mx-auto mb-1" />
                  Loading tracking details...
                </div>
              ) : trackingData?.statusTimeline && trackingData.statusTimeline.length > 0 ? (
                <div className="p-4 bg-[#F8FAFC] rounded-[14px] border border-[#ECECE6] space-y-3">
                  {trackingData.statusTimeline.map((ev, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-xs">
                      <div className="w-2 h-2 rounded-full bg-[#F5B800] mt-1 shrink-0" />
                      <div className="flex-1">
                        <span className="font-bold text-[#101828]">{mapOrderStatus(ev.status).label}</span>
                        {ev.note && <p className="text-[#64748B] text-[11px] mt-0.5">{ev.note}</p>}
                        <span className="text-[10px] text-[#94A3B8] block mt-0.5">
                          {new Date(ev.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-[#F8FAFC] rounded-[14px] border border-[#ECECE6] text-xs text-[#667085]">
                  Order is {mapOrderStatus(selectedOrderDetails.status).label.toLowerCase()}.
                </div>
              )}
            </div>

            {/* Items List */}
            <div className="mb-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085] mb-2">
                Order Items ({selectedOrderDetails.items?.length || 0})
              </h4>
              <div className="divide-y divide-[#ECECE6] border border-[#ECECE6] rounded-[14px] overflow-hidden bg-white">
                {selectedOrderDetails.items && selectedOrderDetails.items.length > 0 ? (
                  selectedOrderDetails.items.map((item, idx) => {
                    const modalItemName = item.name || item.nameSnapshot || "Item";
                    const modalItemImage = normalizeProductImageUrl(
                      item.image || item.imageSnapshot || item.primaryImageUrl || ""
                    );
                    const modalImgKey = `modal-${selectedOrderDetails.id || selectedOrderDetails.orderId}-${item.id || idx}`;
                    return (
                      <div key={item.id || idx} className="p-3.5 flex items-center justify-between gap-3 text-xs font-bold">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-lg border border-[#ECECE6] bg-[#F4F5F8] overflow-hidden flex items-center justify-center shrink-0">
                            {modalItemImage && !brokenImages[modalImgKey] ? (
                              <img
                                src={modalItemImage}
                                alt={modalItemName}
                                className="w-full h-full object-cover"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [modalImgKey]: true }))
                                }
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-[#667085]">
                                {modalItemName.slice(0, 2).toUpperCase() || "FC"}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[#101828] truncate text-sm">{modalItemName}</div>
                            <div className="text-[11px] text-[#667085] font-medium mt-0.5">
                              Qty: {item.quantity || 1} {item.unit ? `· ${item.unit}` : ""} · ₹{item.price || 0} each
                            </div>
                          </div>
                        </div>
                        <div className="text-[#101828] font-extrabold shrink-0 text-sm">
                          ₹{item.lineTotal ?? (Number(item.price || 0) * Number(item.quantity || 1))}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-4 text-xs text-[#667085]">
                    No line items recorded for this order.
                  </div>
                )}
              </div>
            </div>

            {/* Delivery Address Snapshot */}
            {selectedOrderDetails.addressSnapshot && (
              <div className="mb-5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#667085] mb-2">
                  Delivery Address
                </h4>
                <div className="bg-[#F8FAFC] rounded-[14px] p-3.5 border border-[#ECECE6] text-xs text-[#475467] leading-relaxed">
                  <div className="font-bold text-[#101828]">
                    {selectedOrderDetails.addressSnapshot.fullName}
                    {selectedOrderDetails.addressSnapshot.phone ? ` · ${selectedOrderDetails.addressSnapshot.phone}` : ""}
                  </div>
                  <div>
                    {[
                      selectedOrderDetails.addressSnapshot.line1,
                      selectedOrderDetails.addressSnapshot.line2,
                      selectedOrderDetails.addressSnapshot.city,
                      selectedOrderDetails.addressSnapshot.state,
                      selectedOrderDetails.addressSnapshot.pincode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                </div>
              </div>
            )}

            {/* Price Breakdown */}
            <div className="bg-[#F6F6F2] rounded-[14px] p-4 space-y-2 text-xs font-semibold mb-5 border border-[#ECECE6]">
              <div className="flex justify-between text-[#667085]">
                <span>Items Subtotal</span>
                <span>₹{selectedOrderDetails.subtotal ?? selectedOrderDetails.total}</span>
              </div>
              {Number(selectedOrderDetails.discount || 0) > 0 && (
                <div className="flex justify-between text-[#16603A]">
                  <span>
                    Coupon Discount{selectedOrderDetails.couponCode ? ` (${selectedOrderDetails.couponCode})` : ""}
                  </span>
                  <span>-₹{selectedOrderDetails.discount}</span>
                </div>
              )}
              <div className="flex justify-between text-[#667085]">
                <span>Delivery Fee</span>
                <span>{Number(selectedOrderDetails.deliveryFee || 0) === 0 ? "FREE" : `₹${selectedOrderDetails.deliveryFee}`}</span>
              </div>
              {Number(selectedOrderDetails.tax || 0) > 0 && (
                <div className="flex justify-between text-[#667085]">
                  <span>Taxes & Packaging</span>
                  <span>₹{selectedOrderDetails.tax}</span>
                </div>
              )}
              <div className="border-t border-[#ECECE6] pt-2 flex justify-between text-sm font-extrabold text-[#101828]">
                <span>Total Amount</span>
                <span>₹{selectedOrderDetails.total}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center gap-2.5">
              {["PLACED", "PAYMENT_PENDING", "CONFIRMED"].includes(String(selectedOrderDetails.status).toUpperCase()) && (
                <button
                  type="button"
                  onClick={() => handleCancelOrder(selectedOrderDetails)}
                  disabled={isCancellingId === (selectedOrderDetails.id || selectedOrderDetails.orderId)}
                  style={{
                    height: "44px",
                    borderRadius: "999px",
                    border: "1px solid #FECDCA",
                    backgroundColor: "#FFFFFF",
                    color: "#B42318",
                    fontSize: "13px",
                    fontWeight: 700,
                    padding: "0 20px",
                  }}
                  className="hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isCancellingId === (selectedOrderDetails.id || selectedOrderDetails.orderId) ? "Cancelling..." : "Cancel Order"}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleReorder(selectedOrderDetails)}
                disabled={isReorderingId === (selectedOrderDetails.id || selectedOrderDetails.orderId)}
                style={{
                  height: "44px",
                  borderRadius: "999px",
                  backgroundColor: "#F5B800",
                  color: "#101828",
                  fontSize: "14px",
                  fontWeight: 700,
                  padding: "0 20px",
                }}
                className="flex-1 hover:brightness-105 transition-all shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isReorderingId === (selectedOrderDetails.id || selectedOrderDetails.orderId) ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : null}
                <span>Reorder Items</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedOrderDetails(null)}
                style={{
                  height: "44px",
                  borderRadius: "999px",
                  border: "1px solid #D0D5DD",
                  backgroundColor: "#FFFFFF",
                  color: "#101828",
                  fontSize: "14px",
                  fontWeight: 600,
                  padding: "0 20px",
                }}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </ProfileLayout>
  );
}
