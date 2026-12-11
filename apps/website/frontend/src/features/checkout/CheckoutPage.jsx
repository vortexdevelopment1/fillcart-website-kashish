import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MapPin, CreditCard, Sparkles, Check, ArrowLeft, ArrowRight,
  ShieldCheck, AlertCircle, Loader2, Plus, Clock, X, ChevronDown,
  ChevronUp, RotateCcw, AlertTriangle, Building2, Wallet, ShoppingBag
} from "lucide-react";
import Navbar from "../../components/layout/Navbar.jsx";
import Footer from "../../components/layout/Footer.jsx";
import Logo from "../../components/common/Logo.jsx";
import OTPInput from "../../components/common/ui/OTPInput.jsx";
import { useCart } from "../../lib/context/CartContext.jsx";
import apiClient from "../../services/apiClient.js";
import { isValidLuhn, formatCardNumber, formatExpiry, getCardBrand } from "../../lib/utils/luhn.js";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi NCR", "Chandigarh", "Jammu and Kashmir", "Ladakh", "Puducherry",
];

const POPULAR_BANKS = [
  { code: "HDFC", name: "HDFC Bank" },
  { code: "ICICI", name: "ICICI Bank" },
  { code: "SBI", name: "State Bank of India" },
  { code: "AXIS", name: "Axis Bank" },
  { code: "KOTAK", name: "Kotak Mahindra Bank" },
  { code: "PNB", name: "Punjab National Bank" },
  { code: "BOB", name: "Bank of Baroda" },
  { code: "YES", name: "Yes Bank" },
];

const POPULAR_WALLETS = [
  { code: "PAYTM", name: "Paytm Wallet" },
  { code: "PHONEPE", name: "PhonePe Wallet" },
  { code: "AMAZONPAY", name: "Amazon Pay" },
  { code: "MOBIKWIK", name: "MobiKwik" },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toSafeSlug(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildMergeItems(cartItems) {
  return (cartItems || [])
    .filter((it) => it && (it.id || it.productId || it.slug || it.name))
    .map((it) => {
      const isIdUuid = it.id && UUID_REGEX.test(String(it.id));
      const isProdIdUuid = it.productId && UUID_REGEX.test(String(it.productId));
      const validUuid = isProdIdUuid ? String(it.productId) : isIdUuid ? String(it.id) : undefined;
      const validSlug = it.slug || toSafeSlug(it.name) || undefined;

      const itemObj = {
        quantity: Math.min(20, Math.max(1, it.quantity || 1)),
      };

      if (validUuid) {
        itemObj.productId = validUuid;
      }
      if (validSlug) {
        itemObj.slug = validSlug;
      }

      if (!itemObj.productId && !itemObj.slug) {
        itemObj.slug = toSafeSlug(it.name || it.title || "product");
      }

      return itemObj;
    });
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { cart, clearCart, user, loadingUser } = useCart();

  // Current active step (1: Address, 2: Payment, 3: Review, 4: OTP, 5: Failed)
  const [currentStep, setCurrentStep] = useState(1);

  // Server-authoritative cart and sync state
  const [serverCart, setServerCart] = useState(null);
  const [syncingCart, setSyncingCart] = useState(true);
  const [cartSyncError, setCartSyncError] = useState("");
  const [itemsChangedWarning, setItemsChangedWarning] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showAddAddressForm, setShowAddAddressForm] = useState(false);
  const [newAddressForm, setNewAddressForm] = useState({
    label: "Home",
    fullName: "",
    phone: "",
    line1: "",
    line2: "",
    city: "Indore",
    state: "Madhya Pradesh",
    pincode: "452001",
    isDefault: false,
  });
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState("");

  // Payment methods state
  const [availableMethods, setAvailableMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState("UPI"); // UPI, CARD, NETBANKING, WALLET, COD
  const [upiId, setUpiId] = useState("");
  const [cardDetails, setCardDetails] = useState({
    cardNumber: "",
    expiry: "",
    cardholderName: "",
    cvv: "",
  });
  const [selectedBank, setSelectedBank] = useState("HDFC");
  const [selectedWallet, setSelectedWallet] = useState("PAYTM");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentFormError, setPaymentFormError] = useState("");

  // Online Payment Session & OTP state
  const [activeOrder, setActiveOrder] = useState(null);
  const [activePayment, setActivePayment] = useState(null);
  const [otpValue, setOtpValue] = useState("");
  const [otpError, setOtpError] = useState("");
  const [resendTimer, setResendTimer] = useState(30);
  const [sessionExpirySeconds, setSessionExpirySeconds] = useState(900); // 15 mins default
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isResendingOtp, setIsResendingOtp] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [paymentFailureReason, setPaymentFailureReason] = useState("");

  // Collapsible Demo Help toggle
  const [showDemoHelp, setShowDemoHelp] = useState(true);

  // 1. Guard check: redirect unauthenticated users to login with returnTo
  useEffect(() => {
    if (!loadingUser && !user) {
      navigate("/login?redirect=/checkout&returnTo=/checkout", { replace: true });
    }
  }, [user, loadingUser, navigate]);

  // 2. Initialize and sync local cart with server on load (StrictMode-safe shared promise guard)
  const syncPromiseRef = useRef(null);

  useEffect(() => {
    if (loadingUser || !user) return;

    let isMounted = true;
    setSyncingCart(true);
    setCartSyncError("");

    if (!syncPromiseRef.current || syncPromiseRef.current.userId !== user.id) {
      const promise = (async () => {
        // If local cart is completely empty, user shouldn't checkout
        if (!cart || cart.length === 0) {
          // Check if there's an ongoing active payment session in sessionStorage
          const savedOrderId = sessionStorage.getItem("checkout_active_order_id");
          const savedPaymentId = sessionStorage.getItem("checkout_active_payment_id");
          const savedOrderNumber = sessionStorage.getItem("checkout_order_number");

          if (savedOrderId && savedPaymentId) {
            // Restore OTP state for pending order
            try {
              const payment = await apiClient.get(`/payments/${savedPaymentId}`);
              const order = await apiClient.get(`/orders/${savedOrderNumber || savedOrderId}`);
              if (order?.status === "PAYMENT_PENDING" && payment?.status === "OTP_PENDING") {
                return { kind: "restore", order, payment };
              }
            } catch (err) {
              sessionStorage.removeItem("checkout_active_order_id");
              sessionStorage.removeItem("checkout_active_payment_id");
              sessionStorage.removeItem("checkout_order_number");
            }
          }

          return { kind: "empty" };
        }

        // 1. Replace server cart sequentially: First DELETE /cart, then POST /cart/merge
        try {
          await apiClient.delete("/cart");
        } catch (e) {
          // Ignore if cart was already empty
        }

        // 2. Merge local cart snapshot: POST /cart/merge
        const mergePayload = buildMergeItems(cart);

        if (mergePayload.length > 0) {
          await apiClient.post("/cart/merge", { items: mergePayload });
        }

        // 3. Apply saved coupon if user had one applied in CartPage
        const savedCoupon = sessionStorage.getItem("fillcart_applied_coupon");
        if (savedCoupon) {
          try {
            await apiClient.post("/coupons/apply", { code: savedCoupon });
          } catch (couponErr) {
            console.warn("Could not apply coupon on checkout load:", couponErr.message);
          }
        }

        // 4. Fetch authoritative server cart totals
        const authoritativeCart = await apiClient.get("/cart");
        return { kind: "synced", authoritativeCart, expectedLength: cart.length };
      })();

      syncPromiseRef.current = { userId: user.id, promise };
    }

    syncPromiseRef.current.promise
      .then((result) => {
        if (!isMounted || !result) return;
        if (result.kind === "restore") {
          setActiveOrder(result.order);
          setActivePayment(result.payment);
          setCurrentStep(4);
        } else if (result.kind === "synced") {
          setServerCart(result.authoritativeCart);
          if (result.authoritativeCart?.items?.length !== result.expectedLength) {
            setItemsChangedWarning(true);
          }
        }
      })
      .catch((err) => {
        if (isMounted) {
          setCartSyncError(err?.message || "Failed to sync cart with server. Please refresh.");
        }
      })
      .finally(() => {
        if (isMounted) {
          setSyncingCart(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [user, loadingUser]);

  // 3. Load user addresses & payment methods
  useEffect(() => {
    let isMounted = true;

    async function loadInitialData() {
      if (!user) return;
      setLoadingAddresses(true);

      try {
        // Fetch addresses
        const addrRes = await apiClient.get("/addresses");
        const list = Array.isArray(addrRes) ? addrRes : (addrRes?.addresses || []);
        if (isMounted) {
          setAddresses(list);
          const defaultAddr = list.find((a) => a.isDefault) || list[0];
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr.id);
          } else {
            setShowAddAddressForm(true);
          }
        }

        // Fetch payment methods
        try {
          const methodsRes = await apiClient.get("/payments/methods");
          const methodsList = Array.isArray(methodsRes) ? methodsRes : (methodsRes?.methods || []);
          if (isMounted && methodsList.length > 0) {
            setAvailableMethods(methodsList);
          }
        } catch (e) {
          if (isMounted) {
            setPaymentFormError("Unable to load payment methods. Please refresh and try again.");
          }
        }
      } catch (err) {
        console.error("Error loading checkout data:", err);
      } finally {
        if (isMounted) {
          setLoadingAddresses(false);
        }
      }
    }

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // 4. Timers for OTP resend and payment session expiration
  useEffect(() => {
    if (currentStep !== 4) return;

    // Resend cooldown timer
    const resendInterval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    // 15-minute order expiry countdown timer
    const expiryInterval = setInterval(() => {
      setSessionExpirySeconds((prev) => {
        if (prev <= 1) {
          clearInterval(expiryInterval);
          setPaymentFailureReason("Payment session has expired (15 minutes limit). Please place a new order.");
          setCurrentStep(5);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(resendInterval);
      clearInterval(expiryInterval);
    };
  }, [currentStep]);

  // Handle adding new address inline
  const handleSaveNewAddress = async (e) => {
    e.preventDefault();
    setAddressError("");

    if (!newAddressForm.fullName.trim() || newAddressForm.fullName.trim().length < 2) {
      setAddressError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^\+?[0-9\s-]{7,15}$/.test(newAddressForm.phone.trim())) {
      setAddressError("Please enter a valid phone number (10 digits).");
      return;
    }
    if (!newAddressForm.line1.trim() || newAddressForm.line1.trim().length < 5) {
      setAddressError("House/Flat/Street address must be at least 5 characters.");
      return;
    }
    if (!/^[0-9]{6}$/.test(newAddressForm.pincode.trim())) {
      setAddressError("Please enter a valid 6-digit Indian pincode.");
      return;
    }

    setSavingAddress(true);
    try {
      const created = await apiClient.post("/addresses", {
        label: newAddressForm.label || "Home",
        fullName: newAddressForm.fullName.trim(),
        phone: newAddressForm.phone.trim(),
        line1: newAddressForm.line1.trim(),
        line2: newAddressForm.line2.trim() || undefined,
        city: newAddressForm.city.trim() || "Indore",
        state: newAddressForm.state.trim() || "Madhya Pradesh",
        pincode: newAddressForm.pincode.trim(),
        isDefault: newAddressForm.isDefault || addresses.length === 0,
      });

      const updatedList = [created, ...addresses];
      setAddresses(updatedList);
      setSelectedAddressId(created.id);
      setShowAddAddressForm(false);
      setNewAddressForm({
        label: "Home",
        fullName: user?.fullName || "",
        phone: user?.phone || "",
        line1: "",
        line2: "",
        city: "Indore",
        state: "Madhya Pradesh",
        pincode: "452001",
        isDefault: false,
      });
    } catch (err) {
      setAddressError(err?.message || "Failed to save address. Please check fields.");
    } finally {
      setSavingAddress(false);
    }
  };

  // Step 2 validation before advancing to Step 3 Review
  const handleProceedToReview = (e) => {
    e?.preventDefault();
    setPaymentFormError("");

    if (selectedMethod === "UPI") {
      const cleaned = upiId.trim();
      if (!cleaned) {
        setPaymentFormError("UPI ID is required (e.g. yourname@oksbi).");
        return;
      }
      if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9.\-_]{2,64}$/.test(cleaned)) {
        setPaymentFormError("Invalid UPI ID format. Expected format: name@handle (e.g. rahul@okhdfc).");
        return;
      }
    } else if (selectedMethod === "CARD") {
      const sanitizedCard = cardDetails.cardNumber.replace(/\s/g, "");
      if (!sanitizedCard) {
        setPaymentFormError("Card number is required.");
        return;
      }
      if (!isValidLuhn(sanitizedCard)) {
        setPaymentFormError("Invalid card number (failed Luhn checksum). Please check digits.");
        return;
      }
      if (!cardDetails.expiry || !/^(0[1-9]|1[0-2])\/?([0-9]{2})$/.test(cardDetails.expiry)) {
        setPaymentFormError("Invalid expiry date (expected MM/YY).");
        return;
      }
      if (!cardDetails.cvv || !/^\d{3,4}$/.test(cardDetails.cvv)) {
        setPaymentFormError("Invalid CVV (must be 3 or 4 digits).");
        return;
      }
      if (!cardDetails.cardholderName.trim()) {
        setPaymentFormError("Cardholder name is required.");
        return;
      }
    } else if (selectedMethod === "NETBANKING") {
      if (!selectedBank) {
        setPaymentFormError("Please select a bank for Net Banking.");
        return;
      }
    } else if (selectedMethod === "WALLET") {
      if (!selectedWallet) {
        setPaymentFormError("Please select a wallet provider.");
        return;
      }
    }

    setCurrentStep(3);
  };

  // Step 3: Execute Order & Payment Placement
  const handleExecuteOrder = async () => {
    if (isSubmittingOrder) return;
    if (!selectedAddressId) {
      setCurrentStep(1);
      return;
    }

    setIsSubmittingOrder(true);
    setPaymentFormError("");

    try {
      // Ensure server cart is synchronized with local cart items before placing order
      const verifyServerCart = await apiClient.get("/cart");
      if (!verifyServerCart?.items || verifyServerCart.items.length === 0) {
        const fallbackMerge = buildMergeItems(cart);
        if (fallbackMerge.length > 0) {
          await apiClient.post("/cart/merge", { items: fallbackMerge });
        }
      }

      if (selectedMethod === "COD") {
        // COD Order Flow: Direct Placement
        const order = await apiClient.post("/orders", {
          addressId: selectedAddressId,
          paymentMethod: "COD",
          notes: orderNotes.trim() || undefined,
        });

        clearCart();
        sessionStorage.removeItem("fillcart_applied_coupon");
        sessionStorage.removeItem("checkout_active_order_id");
        sessionStorage.removeItem("checkout_active_payment_id");
        sessionStorage.removeItem("checkout_order_number");

        navigate(`/order-confirmed/${order.orderNumber}`, { replace: true });
        return;
      }

      // ONLINE Payment Flow:
      // 1. Create order in PAYMENT_PENDING status
      const order = await apiClient.post("/orders", {
        addressId: selectedAddressId,
        paymentMethod: "ONLINE",
        notes: orderNotes.trim() || undefined,
      });

      setActiveOrder(order);
      sessionStorage.setItem("checkout_active_order_id", order.id);
      sessionStorage.setItem("checkout_order_number", order.orderNumber);

      // 2. Prepare payment details strictly in-memory
      let methodDetails = {};
      if (selectedMethod === "UPI") {
        methodDetails = { upiId: upiId.trim() };
      } else if (selectedMethod === "CARD") {
        methodDetails = {
          cardNumber: cardDetails.cardNumber.replace(/\s/g, ""),
          expiry: cardDetails.expiry,
          cardholderName: cardDetails.cardholderName.trim(),
          cvv: cardDetails.cvv,
        };
      } else if (selectedMethod === "NETBANKING") {
        methodDetails = { bankCode: selectedBank };
      } else if (selectedMethod === "WALLET") {
        methodDetails = { walletCode: selectedWallet };
      }

      // 3. Initiate payment session
      const paymentRes = await apiClient.post("/payments/initiate", {
        orderId: order.id,
        method: selectedMethod,
        details: methodDetails,
      });

      // SECURITY: Discard sensitive card details and CVV immediately
      setCardDetails({ cardNumber: "", expiry: "", cardholderName: "", cvv: "" });

      setActivePayment(paymentRes);
      sessionStorage.setItem("checkout_active_payment_id", paymentRes.paymentId);

      setResendTimer(30);
      setSessionExpirySeconds(900); // 15 mins window
      setOtpValue("");
      setOtpError("");
      setCurrentStep(4);
    } catch (err) {
      setPaymentFormError(err?.message || "Failed to initiate payment. Please try again.");
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Step 4: Verify OTP
  const handleVerifyOtp = async (otpToVerify = otpValue) => {
    if (!activePayment?.paymentId) return;
    if (!otpToVerify || otpToVerify.length !== 6) {
      setOtpError("Please enter the complete 6-digit OTP.");
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError("");

    try {
      const verifyRes = await apiClient.post(`/payments/${activePayment.paymentId}/verify-otp`, {
        otp: otpToVerify,
      });

      // Payment successful!
      clearCart();
      sessionStorage.removeItem("fillcart_applied_coupon");
      sessionStorage.removeItem("checkout_active_order_id");
      sessionStorage.removeItem("checkout_active_payment_id");
      sessionStorage.removeItem("checkout_order_number");

      const targetOrderNumber = verifyRes?.orderNumber || activeOrder?.orderNumber;
      navigate(`/order-confirmed/${targetOrderNumber}`, { replace: true });
    } catch (err) {
      // If payment failed permanently (declined, attempts exceeded, or expired)
      if (
        err?.code === "PAYMENT_DECLINED" ||
        err?.code === "OTP_ATTEMPTS_EXCEEDED" ||
        err?.code === "ORDER_PAYMENT_EXPIRED"
      ) {
        setPaymentFailureReason(err.message);
        setCurrentStep(5);
      } else {
        setOtpError(err?.message || "Invalid OTP entered. Please try again.");
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Step 4: Resend OTP
  const handleResendOtp = async () => {
    if (resendTimer > 0 || isResendingOtp || !activePayment?.paymentId) return;
    setIsResendingOtp(true);
    setOtpError("");

    try {
      const res = await apiClient.post(`/payments/${activePayment.paymentId}/resend-otp`);
      setResendTimer(30);
      if (res?.devHint) {
        setActivePayment((prev) => ({ ...prev, devHint: res.devHint }));
      }
    } catch (err) {
      setOtpError(err?.message || "Could not resend OTP. Max resends reached.");
    } finally {
      setIsResendingOtp(false);
    }
  };

  // Step 4: Cancel Payment
  const handleCancelPayment = async () => {
    if (!activePayment?.paymentId) return;
    try {
      await apiClient.post(`/payments/${activePayment.paymentId}/cancel`);
    } catch (e) {
      console.warn("Cancel payment warning:", e.message);
    }
    // Return to Step 2 so user can select another method
    setCurrentStep(2);
  };

  // Step 5: Cancel entire order
  const handleCancelOrder = async () => {
    if (!activeOrder?.id) return;
    try {
      await apiClient.post(`/orders/${activeOrder.id}/cancel`, {
        reason: "Customer cancelled payment checkout session",
      });
    } catch (e) {
      console.warn("Cancel order warning:", e.message);
    }
    sessionStorage.removeItem("checkout_active_order_id");
    sessionStorage.removeItem("checkout_active_payment_id");
    sessionStorage.removeItem("checkout_order_number");
    navigate("/cart");
  };

  // Selected address object
  const chosenAddress = addresses.find((a) => a.id === selectedAddressId);

  // Format remaining countdown time (MM:SS)
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Loading state
  if (syncingCart || loadingAddresses) {
    return (
      <div className="bg-white min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Loader2 className="animate-spin text-[#FEC201] mb-4" size={40} />
          <h2 className="text-xl font-black text-[#111925]">Preparing your secure checkout...</h2>
          <p className="text-sm text-[#6B7280] font-medium mt-1">Checking live stock and calculating totals.</p>
        </main>
        <Footer />
      </div>
    );
  }

  // Empty cart fallback
  if ((!cart || cart.length === 0) && currentStep < 4) {
    return (
      <div className="bg-white min-h-screen text-[#111925] flex flex-col font-sans" style={{ fontFamily: "'Manrope', sans-serif" }}>
        <Navbar />
        <main className="max-w-md mx-auto px-6 py-16 flex-1 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-full bg-[#FCF4E3] border border-[#FEC201]/40 flex items-center justify-center mb-4">
            <ShoppingBag size={28} className="text-[#111925]" />
          </div>
          <h1 className="text-2xl font-black text-[#111925] mb-2">Your cart is empty</h1>
          <p className="text-sm text-[#6B7280] font-semibold mb-6">
            Please add some fresh items to your cart before proceeding to checkout.
          </p>
          <Link
            to="/categories"
            className="w-full bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold py-3.5 rounded-full text-sm transition-colors text-center shadow-md"
          >
            Browse Products
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  // Authoritative bill summary
  const displaySubtotal = serverCart?.subtotal ?? cart.reduce((t, i) => t + (i?.price || 0) * (i?.quantity || 1), 0);
  const displayDiscount = serverCart?.discount ?? 0;
  const displayDelivery = serverCart?.deliveryFee ?? (displaySubtotal >= 299 ? 0 : 39);
  const displayTax = serverCart?.tax ?? 15;
  const displayTotal = serverCart?.total ?? Math.max(0, displaySubtotal - displayDiscount + displayDelivery + displayTax);

  return (
    <div className="bg-[#FAFBFD] min-h-screen text-[#111925] font-sans flex flex-col" style={{ fontFamily: "'Manrope', sans-serif" }}>
      <Navbar />

      {/* Checkout Header & Steps Indicator */}
      <div className="bg-white border-b border-[#ECEEF2] sticky top-0 z-30 shadow-2xs">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/cart"
              className="w-8 h-8 rounded-full bg-[#F4F5F8] hover:bg-[#FCF4E3] border border-[#ECEEF2] flex items-center justify-center text-[#111925] transition-colors"
              title="Return to Cart"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="text-lg font-black text-[#111925] leading-tight">Secure Checkout</h1>
              <p className="text-xs text-[#6B7280] font-semibold flex items-center gap-1">
                <ShieldCheck size={13} className="text-[#0F8A43]" /> 100% Secure 15-Minute Delivery
              </p>
            </div>
          </div>

          {/* Stepper Wizard (Steps 1 to 3) */}
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors ${currentStep === 1 ? "bg-[#111925] text-white" : currentStep > 1 ? "bg-[#0F8A43] text-white" : "bg-[#F4F5F8] text-[#6B7280]"}`}>
              {currentStep > 1 ? <Check size={12} strokeWidth={3} /> : <span>1</span>}
              <span>Address</span>
            </div>
            <div className="w-4 h-[2px] bg-[#ECEEF2]" />
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors ${currentStep === 2 ? "bg-[#111925] text-white" : currentStep > 2 ? "bg-[#0F8A43] text-white" : "bg-[#F4F5F8] text-[#6B7280]"}`}>
              {currentStep > 2 ? <Check size={12} strokeWidth={3} /> : <span>2</span>}
              <span>Payment</span>
            </div>
            <div className="w-4 h-[2px] bg-[#ECEEF2]" />
            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-colors ${currentStep >= 3 ? "bg-[#111925] text-white" : "bg-[#F4F5F8] text-[#6B7280]"}`}>
              <span>3</span>
              <span>Review</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1">
        {/* Out-of-stock / items adjusted alert */}
        {itemsChangedWarning && (
          <div className="mb-6 bg-[#FCF4E3] border border-[#FEC201]/60 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#111925] font-semibold">
            <AlertTriangle size={18} className="text-[#FEC201] shrink-0 mt-0.5" />
            <div>
              <strong className="font-extrabold block text-sm">Cart item availability updated:</strong>
              Some items in your cart were adjusted or unavailable in current store inventory. Bill totals reflect current stock.
            </div>
          </div>
        )}

        {/* Collapsible Demo Help Banner */}
        <div className="mb-6 bg-white border border-[#ECEEF2] rounded-2xl overflow-hidden shadow-2xs">
          <button
            type="button"
            onClick={() => setShowDemoHelp((prev) => !prev)}
            className="w-full px-4 py-2.5 bg-[#F4F5F8] hover:bg-[#ECEEF2]/70 flex items-center justify-between text-xs font-extrabold text-[#111925] transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#FEC201]" />
              Demo Gateway Help & Test Credentials
            </span>
            {showDemoHelp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          {showDemoHelp && (
            <div className="p-4 text-xs space-y-1.5 bg-white text-[#6B7280] font-medium border-t border-[#ECEEF2]">
              <p><strong className="text-[#111925]">Valid OTP:</strong> Use <code className="bg-[#FCF4E3] text-[#111925] px-1.5 py-0.5 rounded font-mono font-bold">123456</code> for any payment method.</p>
              <p><strong className="text-[#111925]">Test Decline Simulation:</strong> Enter Card Number <code className="bg-[#F4F5F8] text-[#111925] px-1.5 py-0.5 rounded font-mono font-bold">4000 0000 0000 0002</code> or UPI ID ending with <code className="bg-[#F4F5F8] text-[#111925] px-1.5 py-0.5 rounded font-mono font-bold">@fail</code> to simulate a bank decline.</p>
              <p className="text-[11px] text-[#0F8A43] font-bold">ℹ️ This is a safe development sandbox — no real financial charges or credentials are processed.</p>
            </div>
          )}
        </div>

        {/* Layout: Left Content (Wizard / OTP / Failure) + Right Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 sm:gap-8 items-start">
          
          {/* LEFT COLUMN: ACTIVE STEP */}
          <div className="space-y-6">

            {/* STEP 1: DELIVERY ADDRESS */}
            {currentStep === 1 && (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-[#ECEEF2] pb-4">
                  <h2 className="text-lg font-black text-[#111925] flex items-center gap-2">
                    <MapPin size={20} className="text-[#FEC201]" />
                    <span>Select Delivery Address</span>
                  </h2>
                  {!showAddAddressForm && (
                    <button
                      type="button"
                      onClick={() => setShowAddAddressForm(true)}
                      className="text-xs text-[#111925] bg-[#FCF4E3] hover:bg-[#FEC201] border border-[#FEC201]/40 px-3 py-1.5 rounded-full font-extrabold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus size={13} /> Add New
                    </button>
                  )}
                </div>

                {/* Inline New Address Form */}
                {showAddAddressForm && (
                  <form onSubmit={handleSaveNewAddress} className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-[#ECEEF2]">
                      <h3 className="text-xs font-black uppercase text-[#111925] tracking-wide">Add New Delivery Address</h3>
                      <button
                        type="button"
                        onClick={() => setShowAddAddressForm(false)}
                        className="text-[#6B7280] hover:text-[#111925] cursor-pointer"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {addressError && (
                      <div className="text-rose-600 text-xs font-bold bg-rose-50 p-2.5 rounded-xl border border-rose-200 flex items-center gap-1.5">
                        <AlertCircle size={14} /> {addressError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Address Label</label>
                        <select
                          value={newAddressForm.label}
                          onChange={(e) => setNewAddressForm({ ...newAddressForm, label: e.target.value })}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        >
                          <option value="Home">Home</option>
                          <option value="Work">Work</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="Receiver's name"
                          value={newAddressForm.fullName}
                          onChange={(e) => setNewAddressForm({ ...newAddressForm, fullName: e.target.value })}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Contact Phone *</label>
                        <input
                          type="tel"
                          required
                          placeholder="10-digit mobile number"
                          value={newAddressForm.phone}
                          onChange={(e) => setNewAddressForm({ ...newAddressForm, phone: e.target.value })}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Pincode (Indore Area) *</label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          placeholder="e.g. 452001"
                          value={newAddressForm.pincode}
                          onChange={(e) => setNewAddressForm({ ...newAddressForm, pincode: e.target.value })}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Flat / House / Street Address *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Flat 302, Sunshine Residency, Ring Road"
                        value={newAddressForm.line1}
                        onChange={(e) => setNewAddressForm({ ...newAddressForm, line1: e.target.value })}
                        className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Landmark / Area (Optional)</label>
                        <input
                          type="text"
                          placeholder="Near City Mall, Vijay Nagar"
                          value={newAddressForm.line2}
                          onChange={(e) => setNewAddressForm({ ...newAddressForm, line2: e.target.value })}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">City</label>
                        <input
                          type="text"
                          disabled
                          value="Indore"
                          className="w-full bg-slate-100 border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#6B7280]"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddAddressForm(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B7280] hover:bg-slate-200 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingAddress}
                        className="bg-[#111925] hover:bg-slate-800 text-white px-5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        {savingAddress && <Loader2 size={12} className="animate-spin" />}
                        Save Address
                      </button>
                    </div>
                  </form>
                )}

                {/* Saved Addresses Cards */}
                {addresses.length === 0 && !showAddAddressForm ? (
                  <div className="text-center py-8 border border-dashed border-[#ECEEF2] rounded-2xl">
                    <p className="text-xs text-[#6B7280] font-bold mb-3">No saved delivery addresses found.</p>
                    <button
                      type="button"
                      onClick={() => setShowAddAddressForm(true)}
                      className="bg-[#FEC201] text-[#111925] px-5 py-2.5 rounded-full text-xs font-extrabold cursor-pointer"
                    >
                      Add Your Delivery Address
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {addresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`border rounded-2xl p-4 cursor-pointer relative transition-all ${
                            isSelected
                              ? "border-[#FEC201] bg-[#FCF4E3]/40 ring-2 ring-[#FEC201]"
                              : "border-[#ECEEF2] hover:border-[#FEC201] bg-white"
                          }`}
                        >
                          <div className="flex justify-between items-center mb-2">
                            <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${isSelected ? "bg-[#FEC201] text-[#111925]" : "bg-[#F4F5F8] text-[#6B7280]"}`}>
                              {addr.label || "Home"}
                            </span>
                            {isSelected && <Check size={16} className="text-[#111925]" />}
                          </div>
                          <div className="text-xs font-extrabold text-[#111925] mb-1">{addr.fullName}</div>
                          <p className="text-xs text-[#6B7280] font-medium line-clamp-2 leading-relaxed mb-2">
                            {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}, {addr.city} ({addr.pincode})
                          </p>
                          <div className="text-[11px] text-[#111925] font-semibold">{addr.phone}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Continue button */}
                <div className="pt-4 border-t border-[#ECEEF2] flex justify-end">
                  <button
                    type="button"
                    disabled={!selectedAddressId}
                    onClick={() => setCurrentStep(2)}
                    className="bg-[#FEC201] hover:bg-[#F5B800] disabled:opacity-40 text-[#111925] font-extrabold px-7 py-3 rounded-full text-xs transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <span>Proceed to Payment</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: PAYMENT METHOD */}
            {currentStep === 2 && (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-[#ECEEF2] pb-4">
                  <h2 className="text-lg font-black text-[#111925] flex items-center gap-2">
                    <CreditCard size={20} className="text-[#FEC201]" />
                    <span>Select Payment Option</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs text-[#6B7280] hover:text-[#111925] font-bold"
                  >
                    Edit Address
                  </button>
                </div>

                {paymentFormError && (
                  <div className="bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold p-3 rounded-2xl flex items-center gap-2">
                    <AlertCircle size={15} /> {paymentFormError}
                  </div>
                )}

                {/* Method Options Selector */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    { id: "UPI", label: "UPI", icon: Sparkles },
                    { id: "CARD", label: "Card", icon: CreditCard },
                    { id: "NETBANKING", label: "NetBanking", icon: Building2 },
                    { id: "WALLET", label: "Wallet", icon: Wallet },
                    { id: "COD", label: "Cash on Delivery", icon: MapPin },
                  ].map((m) => {
                    const isSelected = selectedMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMethod(m.id);
                          setPaymentFormError("");
                        }}
                        className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                          isSelected
                            ? "border-[#FEC201] bg-[#FCF4E3] text-[#111925] ring-2 ring-[#FEC201]"
                            : "border-[#ECEEF2] hover:border-slate-300 bg-white text-[#6B7280]"
                        }`}
                      >
                        <m.icon size={18} className={isSelected ? "text-[#111925]" : "text-[#6B7280]"} />
                        <span className="text-xs font-extrabold">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Method Form Inputs */}
                <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-5">
                  {/* UPI Input */}
                  {selectedMethod === "UPI" && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-extrabold text-[#111925]">Enter UPI Virtual Payment Address (VPA)</label>
                        <span className="text-[10px] text-[#0F8A43] font-bold">Instant 15-min dispatch</span>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. rahul@oksbi or paytmuser@paytm"
                        value={upiId}
                        onChange={(e) => {
                          setUpiId(e.target.value);
                          setPaymentFormError("");
                        }}
                        className="w-full bg-white border border-[#ECEEF2] rounded-xl px-4 py-2.5 text-xs font-bold text-[#111925] outline-none focus:border-[#FEC201]"
                      />
                      <p className="text-[11px] text-[#6B7280]">
                        Enter any valid UPI ID (e.g. <span className="font-mono text-[#111925]">user@okhdfc</span>). To test decline hook: enter <span className="font-mono text-rose-600">test@fail</span>.
                      </p>
                    </div>
                  )}

                  {/* Card Input */}
                  {selectedMethod === "CARD" && (
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="text-xs font-extrabold text-[#111925]">Card Number</label>
                          <span className="text-[11px] font-bold text-[#111925] bg-white px-2 py-0.5 rounded border border-[#ECEEF2]">
                            {getCardBrand(cardDetails.cardNumber)}
                          </span>
                        </div>
                        <input
                          type="text"
                          placeholder="4000 0000 0000 0000"
                          maxLength={23}
                          value={cardDetails.cardNumber}
                          onChange={(e) => {
                            setCardDetails({ ...cardDetails, cardNumber: formatCardNumber(e.target.value) });
                            setPaymentFormError("");
                          }}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Expiry (MM/YY)</label>
                          <input
                            type="text"
                            placeholder="MM/YY"
                            maxLength={5}
                            value={cardDetails.expiry}
                            onChange={(e) => {
                              setCardDetails({ ...cardDetails, expiry: formatExpiry(e.target.value) });
                              setPaymentFormError("");
                            }}
                            className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#111925] outline-none focus:border-[#FEC201]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#6B7280] block mb-1">CVV (3 or 4 digits)</label>
                          <input
                            type="password"
                            placeholder="•••"
                            maxLength={4}
                            value={cardDetails.cvv}
                            onChange={(e) => {
                              setCardDetails({ ...cardDetails, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) });
                              setPaymentFormError("");
                            }}
                            className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#111925] outline-none focus:border-[#FEC201]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-[#6B7280] block mb-1">Cardholder Name</label>
                        <input
                          type="text"
                          placeholder="Name as printed on card"
                          value={cardDetails.cardholderName}
                          onChange={(e) => {
                            setCardDetails({ ...cardDetails, cardholderName: e.target.value });
                            setPaymentFormError("");
                          }}
                          className="w-full bg-white border border-[#ECEEF2] rounded-xl px-3 py-2 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                        />
                      </div>

                      <p className="text-[10px] text-[#6B7280]">
                        🔒 Card details are validated in real-time and CVV is immediately discarded per PCI guidelines.
                      </p>
                    </div>
                  )}

                  {/* Net Banking Input */}
                  {selectedMethod === "NETBANKING" && (
                    <div className="space-y-3">
                      <label className="text-xs font-extrabold text-[#111925] block">Select Your Bank</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {POPULAR_BANKS.map((b) => (
                          <button
                            key={b.code}
                            type="button"
                            onClick={() => setSelectedBank(b.code)}
                            className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-center ${
                              selectedBank === b.code
                                ? "border-[#FEC201] bg-white text-[#111925] ring-1 ring-[#FEC201]"
                                : "border-[#ECEEF2] bg-white/70 text-[#6B7280] hover:border-slate-300"
                            }`}
                          >
                            {b.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Wallet Input */}
                  {selectedMethod === "WALLET" && (
                    <div className="space-y-3">
                      <label className="text-xs font-extrabold text-[#111925] block">Select Wallet Provider</label>
                      <div className="grid grid-cols-2 gap-2">
                        {POPULAR_WALLETS.map((w) => (
                          <button
                            key={w.code}
                            type="button"
                            onClick={() => setSelectedWallet(w.code)}
                            className={`p-3 rounded-xl border text-xs font-bold transition-all text-center ${
                              selectedWallet === w.code
                                ? "border-[#FEC201] bg-white text-[#111925] ring-1 ring-[#FEC201]"
                                : "border-[#ECEEF2] bg-white/70 text-[#6B7280] hover:border-slate-300"
                            }`}
                          >
                            {w.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cash on Delivery */}
                  {selectedMethod === "COD" && (
                    <div className="text-xs text-[#111925] space-y-1">
                      <p className="font-extrabold">💵 Cash on Delivery (COD)</p>
                      <p className="text-[#6B7280]">
                        No upfront online payment required. Pay via cash or UPI directly to our delivery partner upon 15-minute door delivery.
                      </p>
                    </div>
                  )}
                </div>

                {/* Back / Next buttons */}
                <div className="pt-4 border-t border-[#ECEEF2] flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs font-bold text-[#6B7280] hover:text-[#111925]"
                  >
                    Back to Address
                  </button>
                  <button
                    type="button"
                    onClick={handleProceedToReview}
                    className="bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold px-7 py-3 rounded-full text-xs transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <span>Review Order</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: REVIEW & PLACE ORDER */}
            {currentStep === 3 && (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm space-y-6">
                <div className="border-b border-[#ECEEF2] pb-4">
                  <h2 className="text-lg font-black text-[#111925]">Review & Confirm Order</h2>
                  <p className="text-xs text-[#6B7280] font-medium mt-0.5">Please check your delivery address and payment choice.</p>
                </div>

                {/* Address Summary */}
                <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#6B7280] tracking-wider block mb-1">Delivering To</span>
                    <div className="text-xs font-extrabold text-[#111925]">{chosenAddress?.fullName} ({chosenAddress?.label || "Home"})</div>
                    <div className="text-xs text-[#6B7280] font-medium mt-0.5">
                      {chosenAddress?.line1}{chosenAddress?.line2 ? `, ${chosenAddress.line2}` : ""}, {chosenAddress?.city} ({chosenAddress?.pincode})
                    </div>
                    <div className="text-[11px] text-[#111925] font-semibold mt-1">Phone: {chosenAddress?.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs text-[#111925] hover:underline font-extrabold"
                  >
                    Change
                  </button>
                </div>

                {/* Payment Method Summary */}
                <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#6B7280] tracking-wider block mb-1">Payment Method</span>
                    <div className="text-xs font-extrabold text-[#111925] flex items-center gap-1.5">
                      {selectedMethod === "UPI" && <span>UPI ({upiId})</span>}
                      {selectedMethod === "CARD" && <span>Card ({getCardBrand(cardDetails.cardNumber)} ending in {cardDetails.cardNumber.replace(/\s/g, "").slice(-4)})</span>}
                      {selectedMethod === "NETBANKING" && <span>Net Banking ({selectedBank})</span>}
                      {selectedMethod === "WALLET" && <span>Wallet ({selectedWallet})</span>}
                      {selectedMethod === "COD" && <span>Cash on Delivery</span>}
                    </div>
                    <span className="text-[11px] text-[#0F8A43] font-bold block mt-0.5">
                      {selectedMethod === "COD" ? "Pay upon arrival" : "Secure online payment"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="text-xs text-[#111925] hover:underline font-extrabold"
                  >
                    Change
                  </button>
                </div>

                {/* Delivery Notes */}
                <div>
                  <label className="text-xs font-extrabold text-[#111925] block mb-1.5">Special Delivery Instructions (Optional)</label>
                  <input
                    type="text"
                    maxLength={300}
                    placeholder="e.g. Ring the bell twice, leave with guard, etc."
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="w-full bg-[#F4F5F8] border border-[#ECEEF2] rounded-xl px-4 py-2.5 text-xs font-semibold text-[#111925] outline-none focus:border-[#FEC201]"
                  />
                </div>

                {paymentFormError && (
                  <div className="bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold p-3 rounded-2xl flex items-center gap-2">
                    <AlertCircle size={15} /> {paymentFormError}
                  </div>
                )}

                {/* Actions */}
                <div className="pt-4 border-t border-[#ECEEF2] flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="text-xs font-bold text-[#6B7280] hover:text-[#111925]"
                  >
                    Back to Payment
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingOrder}
                    onClick={handleExecuteOrder}
                    className="bg-[#FEC201] hover:bg-[#F5B800] disabled:opacity-50 text-[#111925] font-black px-8 py-3.5 rounded-full text-sm transition-all flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    {isSubmittingOrder ? (
                      <>
                        <Loader2 className="animate-spin" size={16} /> Processing...
                      </>
                    ) : (
                      <>
                        {selectedMethod === "COD" ? "Place COD Order" : `Pay ₹${displayTotal}`} · 15m Delivery
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: OTP VERIFICATION SCREEN */}
            {currentStep === 4 && (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 text-center max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-full bg-[#FCF4E3] border border-[#FEC201]/40 flex items-center justify-center mx-auto text-[#111925]">
                  <ShieldCheck size={28} />
                </div>

                <div>
                  <h2 className="text-xl font-black text-[#111925]">Verify Payment OTP</h2>
                  <p className="text-xs text-[#6B7280] font-semibold mt-1">
                    An OTP was sent to authorize payment of <strong className="text-[#111925] font-bold">₹{displayTotal}</strong> for Order #{activeOrder?.orderNumber}.
                  </p>
                </div>

                {/* Prominent Demo Mode Banner */}
                <div className="bg-[#FCF4E3] border border-[#FEC201]/60 rounded-2xl p-4 text-xs font-bold text-[#111925] space-y-1">
                  <div className="flex items-center justify-center gap-1.5 font-extrabold text-sm">
                    <Sparkles size={16} className="text-[#FEC201]" />
                    Demo Payment — No Real Money Deducted
                  </div>
                  <p className="text-[#6B7280]">
                    {activePayment?.devHint || "Test OTP: 123456"}
                  </p>
                </div>

                {otpError && (
                  <div className="bg-rose-50 text-rose-600 border border-rose-200 text-xs font-bold p-3 rounded-xl flex items-center justify-center gap-2">
                    <AlertCircle size={15} /> {otpError}
                  </div>
                )}

                {/* 6-Digit OTP Input */}
                <div className="py-2">
                  <OTPInput
                    length={6}
                    value={otpValue}
                    onChange={(val) => {
                      setOtpValue(val);
                      setOtpError("");
                      if (val.length === 6) {
                        handleVerifyOtp(val);
                      }
                    }}
                    disabled={isVerifyingOtp}
                  />
                </div>

                {/* 15-Minute Expiry & Resend Controls */}
                <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#6B7280] font-semibold gap-2 border-t border-[#ECEEF2] pt-4">
                  <div className="flex items-center gap-1.5 text-amber-600 font-bold">
                    <Clock size={14} /> Session expires in: {formatTime(sessionExpirySeconds)}
                  </div>

                  <div>
                    {resendTimer > 0 ? (
                      <span>Resend OTP in <strong className="font-mono text-[#111925]">{resendTimer}s</strong></span>
                    ) : (
                      <button
                        type="button"
                        disabled={isResendingOtp}
                        onClick={handleResendOtp}
                        className="text-[#111925] font-extrabold hover:underline cursor-pointer flex items-center gap-1"
                      >
                        {isResendingOtp && <Loader2 size={12} className="animate-spin" />}
                        Resend OTP
                      </button>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={isVerifyingOtp || otpValue.length !== 6}
                    onClick={() => handleVerifyOtp()}
                    className="w-full bg-[#FEC201] hover:bg-[#F5B800] disabled:opacity-40 text-[#111925] font-extrabold py-3.5 rounded-full text-xs transition-colors flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    {isVerifyingOtp ? (
                      <>
                        <Loader2 size={14} className="animate-spin" /> Verifying OTP...
                      </>
                    ) : (
                      "Confirm & Pay"
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCancelPayment}
                    className="w-full border border-[#ECEEF2] hover:bg-[#F4F5F8] text-[#6B7280] font-bold py-2.5 rounded-full text-xs transition-colors cursor-pointer"
                  >
                    Cancel Payment & Choose Another Option
                  </button>
                </div>
              </div>
            )}

            {/* STEP 5: PAYMENT FAILED SCREEN */}
            {currentStep === 5 && (
              <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6 text-center max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
                  <AlertCircle size={28} />
                </div>

                <div>
                  <h2 className="text-xl font-black text-[#111925]">Payment Failed</h2>
                  <p className="text-xs text-[#6B7280] font-medium mt-1">
                    {paymentFailureReason || "Transaction could not be completed by issuing bank."}
                  </p>
                </div>

                <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-4 text-xs font-bold text-[#6B7280] text-left space-y-1.5">
                  <div className="flex justify-between">
                    <span>Order Number:</span>
                    <span className="text-[#111925]">#{activeOrder?.orderNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Order Status:</span>
                    <span className="text-amber-600 font-extrabold">PAYMENT_PENDING</span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] pt-1">
                    Your order items and reserved inventory will remain held for 15 minutes. You can retry payment with a different method.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentFormError("");
                      setCurrentStep(2);
                    }}
                    className="w-full bg-[#FEC201] hover:bg-[#F5B800] text-[#111925] font-extrabold py-3.5 rounded-full text-xs transition-colors shadow-md cursor-pointer"
                  >
                    Retry with Another Payment Method
                  </button>

                  <button
                    type="button"
                    onClick={handleCancelOrder}
                    className="w-full border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold py-3 rounded-full text-xs transition-colors cursor-pointer"
                  >
                    Cancel Order
                  </button>
                </div>
              </div>
            )}

          </div>

          {/* RIGHT COLUMN: ORDER SUMMARY SIDEBAR */}
          <div className="bg-white border border-[#ECEEF2] rounded-3xl p-6 shadow-sm space-y-4 sticky top-24">
            <h3 className="font-extrabold text-base text-[#111925] border-b border-[#ECEEF2] pb-3 flex items-center justify-between">
              <span>Order Summary</span>
              <span className="text-xs text-[#6B7280] font-bold font-mono">
                {serverCart?.items?.length || cart.length} items
              </span>
            </h3>

            {/* Items preview list */}
            <div className="max-h-48 overflow-y-auto divide-y divide-[#ECEEF2] pr-1">
              {(serverCart?.items || cart).map((it) => {
                const itemName = it.name || it.nameSnapshot || it.product?.name || "Item";
                const unitPrice = Number(it.unitPrice ?? it.price ?? it.product?.price ?? 0);
                const qty = it.quantity || 1;
                return (
                  <div key={it.id || it.productId} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="font-extrabold text-[#111925] truncate">{itemName}</p>
                      <span className="text-[11px] text-[#6B7280]">Qty: {qty}</span>
                    </div>
                    <span className="font-mono font-extrabold text-[#111925] shrink-0">
                      ₹{Math.round(unitPrice * qty)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bill breakdown */}
            <div className="space-y-2 text-xs font-semibold text-[#6B7280] pt-2 border-t border-[#ECEEF2]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono font-bold text-[#111925]">₹{displaySubtotal}</span>
              </div>

              {displayDiscount > 0 && (
                <div className="flex justify-between text-[#0F8A43] font-bold">
                  <span>Coupon Discount</span>
                  <span className="font-mono">-₹{displayDiscount}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Delivery Fee (15 min)</span>
                <span className="text-[#111925]">
                  {displayDelivery === 0 ? <span className="text-[#0F8A43] font-bold">FREE</span> : <span className="font-mono">₹{displayDelivery}</span>}
                </span>
              </div>

              <div className="flex justify-between">
                <span>Taxes & Packaging</span>
                <span className="font-mono text-[#111925]">₹{displayTax}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-[#ECEEF2] pt-3 flex justify-between items-center">
              <span className="font-black text-sm text-[#111925]">To Pay</span>
              <span className="font-black text-lg text-[#111925] font-mono">₹{displayTotal}</span>
            </div>

            {/* 15-Minute Delivery Promise pill */}
            <div className="bg-[#F4F5F8] border border-[#ECEEF2] rounded-2xl p-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#FEC201] text-[#111925] flex items-center justify-center shrink-0 font-black text-xs">
                ⚡
              </div>
              <div className="text-[11px] leading-tight">
                <span className="font-extrabold text-[#111925] block">Hyperlocal 15-Min Delivery</span>
                <span className="text-[#6B7280] font-medium">Dispatched immediately from nearest hub.</span>
              </div>
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
}
