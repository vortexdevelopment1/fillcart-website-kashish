import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  Check, ArrowRight, ShoppingBag, MapPin, CreditCard,
  Clock, ShieldCheck, AlertCircle, Loader2
} from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import Logo from "../../components/common/Logo.jsx";
import apiClient from "../../services/apiClient.js";
import { useCart } from "../../lib/context/CartContext.jsx";

export default function OrderConfirmedPage() {
  const { orderNumber } = useParams();
  const navigate = useNavigate();
  const { user, loadingUser } = useCart();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loadingUser && !user) {
      navigate(`/login?redirect=${encodeURIComponent(`/order-confirmed/${orderNumber || ""}`)}`, { replace: true });
    }
  }, [loadingUser, user, orderNumber, navigate]);

  useEffect(() => {
    if (loadingUser || !user) return;
    let isMounted = true;

    async function fetchOrder() {
      if (!orderNumber) return;
      setLoading(true);
      setError("");

      try {
        const data = await apiClient.get(`/orders/${orderNumber}`);
        if (isMounted) {
          setOrder(data);
        }
      } catch (err) {
        if (isMounted) {
          setError(err?.message || "Could not retrieve order confirmation details.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchOrder();
    return () => {
      isMounted = false;
    };
  }, [orderNumber, user, loadingUser]);

  if (loading) {
    return (
      <div className="bg-white min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Loader2 className="animate-spin text-[#FEC201] mb-3" size={36} />
          <h2 className="text-lg font-black text-[#111925]">Fetching your order confirmation...</h2>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="bg-white min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
        <Navbar />
        <main className="max-w-md mx-auto px-6 py-16 flex-1 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mb-4 text-rose-600">
            <AlertCircle size={28} />
          </div>
          <h1 className="text-2xl font-black text-[#111925] mb-2">Order Details Not Found</h1>
          <p className="text-xs text-[#6B7280] font-medium mb-6">
            {error || "We could not find the specified order confirmation."}
          </p>
          <div className="flex gap-3 w-full">
            <Link
              to="/profile/orders"
              className="flex-1 bg-[#111925] text-white py-3 rounded-full text-xs font-extrabold text-center"
            >
              My Orders
            </Link>
            <Link
              to="/"
              className="flex-1 bg-[#FEC201] text-[#111925] py-3 rounded-full text-xs font-extrabold text-center shadow-xs"
            >
              Go to Home
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const addr = order.addressSnapshot || {};

  return (
    <div className="bg-[#FAFBFD] min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
      <Navbar />

      <main className="max-w-2xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex-1">
        <div className="bg-white border border-[#ECEEF2] rounded-[32px] p-6 sm:p-10 shadow-lg text-center">
          
          {/* Logo & Celebratory Checkmark */}
          <div className="flex justify-center mb-6">
            <Logo />
          </div>

          <div className="w-16 h-16 rounded-full bg-[#FCF4E3] border border-[#FEC201]/50 text-[#111925] flex items-center justify-center mx-auto mb-4 shadow-inner">
            <Check size={32} strokeWidth={3} className="text-[#111925]" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[#111925] mb-1">
            Order Confirmed!
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] font-semibold mb-6">
            Thank you for ordering with Fillcart. Your items are being packed and will arrive in 15 minutes!
          </p>

          {/* Quick Info Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 text-left mb-6">
            <div>
              <span className="text-[10px] font-black uppercase text-[#6B7280] tracking-wider block">Order ID</span>
              <span className="text-xs font-mono font-black text-[#111925]">#{order.orderNumber}</span>
            </div>
            <div>
              <span className="text-[10px] font-black uppercase text-[#6B7280] tracking-wider block">Payment</span>
              <span className="text-xs font-extrabold text-[#111925]">
                {order.paymentMethod === "COD" ? "Cash on Delivery" : `Online (${order.paymentStatus || "PAID"})`}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[10px] font-black uppercase text-[#6B7280] tracking-wider block">Estimated Delivery</span>
              <span className="text-xs font-extrabold text-[#0F8A43] flex items-center gap-1">
                <Clock size={12} /> 15 Minutes
              </span>
            </div>
          </div>

          {/* Delivery Address Snapshot */}
          <div className="bg-[#FAFBFD] border border-[#ECEEF2] rounded-2xl p-4 text-left mb-6">
            <div className="flex items-center gap-1.5 text-xs font-black text-[#111925] mb-1">
              <MapPin size={14} className="text-[#FEC201]" />
              <span>Delivering to</span>
            </div>
            <div className="text-xs text-[#6B7280] font-medium leading-relaxed pl-5">
              <strong className="text-[#111925] font-extrabold block">{addr.fullName || "Customer"}</strong>
              {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}, {addr.city} ({addr.pincode})
              <span className="block text-[11px] text-[#111925] font-semibold mt-0.5">Phone: {addr.phone}</span>
            </div>
          </div>

          {/* Order Items Preview */}
          {order.items && order.items.length > 0 && (
            <div className="text-left mb-6">
              <h3 className="text-xs font-black text-[#111925] uppercase tracking-wider mb-2">
                Items ({order.items.length})
              </h3>
              <div className="divide-y divide-[#ECEEF2] border border-[#ECEEF2] rounded-2xl overflow-hidden bg-white">
                {order.items.map((it, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-10 h-10 rounded-lg bg-[#F4F5F8] border border-[#ECEEF2] overflow-hidden shrink-0">
                        {it.imageSnapshot ? (
                          <img src={it.imageSnapshot} alt={it.nameSnapshot} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-[#6B7280]">FC</div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-[#111925] truncate">{it.nameSnapshot}</div>
                        <div className="text-[11px] text-[#6B7280]">Qty: {it.quantity}</div>
                      </div>
                    </div>
                    <span className="font-mono font-extrabold text-[#111925] shrink-0">
                      ₹{it.lineTotal || (it.unitPriceSnapshot * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bill Summary */}
          <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 text-xs font-semibold text-[#6B7280] space-y-1.5 text-left mb-8">
            <div className="flex justify-between">
              <span>Item Total</span>
              <span className="font-mono text-[#111925]">₹{order.subtotal}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#0F8A43] font-bold">
                <span>Discount</span>
                <span className="font-mono">-₹{order.discount}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="text-[#111925]">
                {Number(order.deliveryFee) === 0 ? <span className="text-[#0F8A43] font-bold">FREE</span> : <span className="font-mono">₹{order.deliveryFee}</span>}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Taxes & Fees</span>
              <span className="font-mono text-[#111925]">₹{order.tax}</span>
            </div>
            <div className="border-t border-[#ECEEF2] pt-2 flex justify-between items-center text-sm font-black text-[#111925]">
              <span>Total Paid</span>
              <span className="font-mono font-black text-base text-[#111925]">₹{order.total}</span>
            </div>
          </div>

          {/* Action Navigation Buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/profile/orders"
              className="flex-1 bg-[#111925] hover:bg-slate-800 text-white font-extrabold py-3.5 rounded-full text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>Track in Orders</span>
              <ArrowRight size={14} />
            </Link>
            <Link
              to="/"
              className="flex-1 bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold py-3.5 rounded-full text-xs transition-colors text-center shadow-md"
            >
              Continue Shopping
            </Link>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
