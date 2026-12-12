import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import authClient from "../../services/authClient.js";
import customerService from "../../services/customerService.js";
import AuthSplitLayout from "./AuthSplitLayout.jsx";
import GoogleAuthButton from "./GoogleAuthButton.jsx";

const getErrorMessage = (err) => {
  const errorDetail = err?.response?.data?.error;
  if (errorDetail?.message) return errorDetail.message;
  const msg = err?.response?.data?.message;
  if (msg) return msg;
  if (typeof err?.response?.data === "string") return err.response.data;
  if (!err?.response && (err?.code === "ERR_NETWORK" || err?.message?.includes("Network Error"))) {
    return "Central Auth service is currently unreachable. Please try again shortly.";
  }
  return err?.message || "Failed to create customer profile.";
};

export default function CustomerRegistrationPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    address: "",
    pincode: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        name === "name"
          ? value.replace(/[^a-zA-Z\s]/g, "")
          : name === "phone"
            ? value.replace(/\D/g, "").slice(0, 10)
            : name === "email"
              ? value.replace(/[^a-zA-Z0-9._%+-@]/g, "")
              : name === "pincode"
                ? value.replace(/\D/g, "").slice(0, 6)
                : value,
    }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.name.trim() ||
      !form.phone.trim() ||
      !form.email.trim() ||
      !form.password.trim() ||
      !form.address.trim() ||
      !form.pincode.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (form.name.trim().length < 2) {
      setError("Full Name must contain at least 2 letters.");
      return;
    }

    if (!/^\d{10}$/.test(form.phone.trim())) {
      setError("Mobile Number must be exactly 10 digits (no letters or symbols).");
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(form.email.trim())) {
      setError("Please enter a valid email format (e.g. name@gmail.com).");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (!/^\d{6}$/.test(form.pincode.trim())) {
      setError("Pincode must be exactly 6 digits.");
      return;
    }

    if (form.address.trim().length < 5) {
      setError("Please enter a complete delivery address.");
      return;
    }

    setIsSubmitting(true);

    try {
      const formattedPhone = form.phone.trim().startsWith("+")
        ? form.phone.trim()
        : `+91${form.phone.trim()}`;

      await authClient.register({
        email: form.email.trim(),
        password: form.password,
        fullName: form.name.trim(),
        phone: formattedPhone,
        accountType: "CUSTOMER",
      });

      const rawAddress = form.address.trim();
      const addressParts = rawAddress.split(",").map((p) => p.trim()).filter(Boolean);
      const inferredCity =
        addressParts.length > 1
          ? addressParts[addressParts.length - 1]
          : rawAddress;

      if (inferredCity.length >= 2) {
        try {
          await customerService.createAddress({
            label: "Home",
            fullName: form.name.trim(),
            phone: formattedPhone,
            line1: rawAddress,
            city: inferredCity,
            state: "Madhya Pradesh",
            pincode: form.pincode.trim(),
            isDefault: true,
          });
        } catch {
          // Non-fatal: account is already created; user can update address later
        }
      }

      setSuccess("Account registered successfully! Redirecting to login...");
      setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-3">
        {/* Heading */}
        <div className="space-y-0.5">
          <h1 className="text-[22px] sm:text-[24px] font-extrabold text-[#111827] tracking-tight leading-tight">
            Create an account
          </h1>
          <p className="text-xs text-[#6B7280] font-medium">
            Sign up to order fresh groceries and daily essentials
          </p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold p-2.5 rounded-lg flex items-center gap-2">
            <span className="shrink-0 font-black">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-[#EDF7E8] border border-[#BBF7D0] text-[#0F8A43] text-xs font-bold p-2.5 rounded-lg flex items-center gap-2">
            <CheckCircle2 size={15} className="text-[#0F8A43] shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          {/* Full Name & Phone Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-bold text-[#111827]">Full Name</label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <input
                  required
                  type="text"
                  name="name"
                  placeholder="Full name"
                  value={form.name}
                  onChange={handleChange}
                  className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-bold text-[#111827]">Phone Number</label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <span className="px-2.5 py-2 text-[12px] font-semibold text-[#111827] border-r border-[#E5E7EB] bg-[#F9FAFB] select-none shrink-0">
                  +91
                </span>
                <input
                  required
                  type="tel"
                  name="phone"
                  placeholder="10-digit no."
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full min-w-0 bg-transparent px-2.5 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Email Address */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-[#111827]">Email Address</label>
            <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
              <input
                required
                type="email"
                name="email"
                placeholder="name@email.com"
                value={form.email}
                onChange={handleChange}
                className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-[#111827]">Password</label>
            <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
              <input
                required
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={handleChange}
                className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="mr-3 text-[#9CA3AF] hover:text-[#111827] cursor-pointer transition-colors shrink-0"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Delivery Address & Pincode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2 space-y-1 min-w-0">
              <label className="block text-[11px] font-bold text-[#111827]">Delivery Address</label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <textarea
                  required
                  rows={1}
                  name="address"
                  placeholder="House No., Street, Locality"
                  value={form.address}
                  onChange={handleChange}
                  className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none resize-none leading-[18px]"
                />
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-bold text-[#111827]">Pincode</label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <input
                  required
                  type="text"
                  name="pincode"
                  placeholder="6 digits"
                  value={form.pincode}
                  onChange={handleChange}
                  className="w-full min-w-0 bg-transparent px-3 py-2 text-[13px] font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Primary CTA */}
          <button
            type="submit"
            disabled={isSubmitting}
            aria-label={isSubmitting ? "Creating Account..." : "Create Customer Account"}
            className="w-full h-10 bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-50 disabled:cursor-not-allowed text-[#101828] font-extrabold text-[13px] rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer mt-0.5"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-[#101828] border-t-transparent rounded-full animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Create account</span>
            )}
          </button>
        </form>

        {/* Google Sign-In */}
        <GoogleAuthButton />

        {/* Login link */}
        <p className="text-center text-xs text-[#6B7280] font-medium">
          Already have an account?{" "}
          <Link to="/login" className="text-[#111827] font-bold hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
