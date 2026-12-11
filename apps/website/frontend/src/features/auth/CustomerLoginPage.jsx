import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowLeft, Smartphone,
  RotateCcw, CheckCircle2, Eye, EyeOff
} from "lucide-react";
import { useAuth } from "../../lib/context/AuthContext.jsx";
import authClient from "../../services/authClient.js";
import AuthSplitLayout from "./AuthSplitLayout.jsx";
import GoogleAuthButton from "./GoogleAuthButton.jsx";

const isValidEmail = (email) => {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim());
};

const getErrorMessage = (err) => {
  const errorDetail = err?.response?.data?.error;
  if (errorDetail?.message) return errorDetail.message;
  const msg = err?.response?.data?.message;
  if (msg) return msg;
  if (typeof err?.response?.data === "string") return err.response.data;
  if (!err?.response && (err?.code === "ERR_NETWORK" || err?.message?.includes("Network Error"))) {
    return "Central Auth service is currently unreachable. Please try again shortly.";
  }
  return err?.message || "Something went wrong.";
};

export default function CustomerLoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState("phone");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(30);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [loginMode, setLoginMode] = useState("password");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  useEffect(() => {
    if (step !== "otp" || timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, timer]);

  const handleContactChange = (e) => {
    const raw = e.target.value;
    const hasNonDigit = /[^0-9]/.test(raw);

    const normalized = hasNonDigit
      ? raw.replace(/[^a-zA-Z0-9._%+-@]/g, "")
      : raw.slice(0, 10);

    setContact(normalized);
    setError("");
    setInfoMessage("");
  };

  const validateContactInput = (inputVal) => {
    const trimmed = inputVal.trim();
    if (!trimmed) {
      return "Please enter your mobile number or email address.";
    }

    const isEmail = trimmed.includes("@") || /[a-zA-Z]/.test(trimmed);
    if (isEmail) {
      if (!isValidEmail(trimmed)) {
        return "Please enter a valid email format (e.g. name@gmail.com).";
      }
    } else if (!/^\d{10}$/.test(trimmed)) {
      return "Please enter a valid 10-digit mobile number.";
    }
    return null;
  };

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    const validationError = validateContactInput(contact);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!password.trim()) {
      setError("Please enter your account password.");
      return;
    }

    if (!contact.includes("@")) {
      setError("Central Auth login requires your registered email address.");
      return;
    }

    setIsLoggingIn(true);

    try {
      await login({
        email: contact.trim(),
        password,
      });

      const redirectTarget = new URLSearchParams(window.location.search).get("redirect") || "/";
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    const validationError = validateContactInput(contact);
    if (validationError) {
      setError(validationError);
      return;
    }

    const isEmail = contact.includes("@") || /[a-zA-Z]/.test(contact);
    if (isEmail) {
      setError("Central Auth phone verification requires a valid mobile number.");
      return;
    }

    const formattedPhone = contact.trim().startsWith("+")
      ? contact.trim()
      : `+91${contact.trim()}`;

    setIsSendingOtp(true);

    try {
      const res = await authClient.sendOtp({
        phone: formattedPhone,
        accountType: "CUSTOMER",
        purpose: "PHONE_VERIFICATION",
      });

      if (res?.challengeId) {
        setChallengeId(res.challengeId);
      }
      setStep("otp");
      setTimer(res?.cooldownSeconds || 30);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleOtpChange = (index, val) => {
    if (val && !/^\d$/.test(val)) return;
    const next = [...otp];
    next[index] = val;
    setOtp(next);
    setError("");

    if (val && index < 5) {
      const el = document.getElementById(`otp-${index + 1}`);
      if (el) el.focus();
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    const entered = otp.join("");
    if (entered.length < 6) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    const formattedPhone = contact.trim().startsWith("+")
      ? contact.trim()
      : `+91${contact.trim()}`;

    setIsVerifyingOtp(true);

    try {
      const res = await authClient.verifyOtp({
        challengeId,
        otp: entered,
        phone: formattedPhone,
        accountType: "CUSTOMER",
        purpose: "PHONE_VERIFICATION",
      });

      if (res?.verified || res?.success) {
        setError("");
        setStep("phone");
        setLoginMode("password");
        setInfoMessage("Phone verified successfully! Please enter your password to sign in.");
      } else {
        setError("OTP verification could not be completed.");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResend = async () => {
    if (timer > 0 || isSendingOtp) return;
    setError("");
    const formattedPhone = contact.trim().startsWith("+")
      ? contact.trim()
      : `+91${contact.trim()}`;

    setIsSendingOtp(true);

    try {
      const res = await authClient.sendOtp({
        phone: formattedPhone,
        accountType: "CUSTOMER",
        purpose: "PHONE_VERIFICATION",
      });
      if (res?.challengeId) {
        setChallengeId(res.challengeId);
      }
      setTimer(res?.cooldownSeconds || 30);
      setOtp(["", "", "", "", "", ""]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSendingOtp(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-4">
        {/* Heading */}
        <div className="space-y-1">
          <h1 className="text-[26px] sm:text-[28px] font-extrabold text-[#111827] tracking-tight leading-tight">
            Welcome back
          </h1>
          <p className="text-[13px] text-[#6B7280] font-medium">
            Sign in to order fresh groceries and daily essentials
          </p>
        </div>

        {/* Error / Info Alerts */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold p-3 rounded-lg flex items-center gap-2">
            <span className="shrink-0 font-black">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div className="bg-[#FFF8E1] border border-[#FEC201]/40 text-[#92400E] text-xs font-semibold p-3 rounded-lg">
            {infoMessage}
          </div>
        )}

        {/* Password Login Form */}
        {step === "phone" && loginMode === "password" && (
          <form onSubmit={handlePasswordLogin} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#111827]">
                Email Address
              </label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <input
                  required
                  type="email"
                  placeholder="Email address (name@email.com)"
                  value={contact}
                  onChange={handleContactChange}
                  className="w-full min-w-0 bg-transparent px-3.5 py-2.5 text-sm font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[#111827]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setInfoMessage("Please contact FillCarts support or use your registered email & password.");
                  }}
                  className="text-[11px] font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  className="w-full min-w-0 bg-transparent px-3.5 py-2.5 text-sm font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="mr-3 text-[#9CA3AF] hover:text-[#111827] cursor-pointer transition-colors shrink-0"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setLoginMode("otp");
                  setContact("");
                  setError("");
                }}
                className="text-xs font-semibold text-[#111827] hover:underline cursor-pointer"
              >
                Use mobile OTP instead
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              aria-label={isLoggingIn ? "Logging in..." : "Login with Password"}
              className="w-full h-11 bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-50 disabled:cursor-not-allowed text-[#101828] font-extrabold text-sm rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoggingIn ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#101828] border-t-transparent rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        )}

        {/* Phone OTP Request Form */}
        {step === "phone" && loginMode === "otp" && (
          <form onSubmit={handleSendOtp} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#111827]">
                Phone Number
              </label>
              <div className="flex items-center rounded-lg border border-[#E5E7EB] bg-white overflow-hidden focus-within:border-[#111827] focus-within:ring-1 focus-within:ring-[#111827] transition-all">
                <span className="px-3 py-2.5 text-sm font-semibold text-[#111827] border-r border-[#E5E7EB] bg-[#F9FAFB] select-none shrink-0">
                  +91
                </span>
                <input
                  required
                  type="tel"
                  placeholder="Enter mobile number"
                  value={contact}
                  onChange={handleContactChange}
                  className="w-full min-w-0 bg-transparent px-3.5 py-2.5 text-sm font-medium text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setContact("");
                setError("");
              }}
              className="text-xs font-semibold text-[#111827] hover:underline cursor-pointer"
            >
              Use email instead
            </button>

            <button
              type="submit"
              disabled={isSendingOtp}
              className="w-full h-11 bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-50 disabled:cursor-not-allowed text-[#101828] font-extrabold text-sm rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSendingOtp ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#101828] border-t-transparent rounded-full animate-spin" />
                  <span>Sending OTP...</span>
                </>
              ) : (
                <>
                  <span>Send OTP</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        )}

        {/* Step 2: OTP Verification */}
        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 bg-[#FFFDF4] border border-[#E5E7EB] text-[#111827] rounded-xl flex items-center justify-center mx-auto mb-2">
                <Smartphone size={22} />
              </div>
              <h3 className="text-base font-extrabold text-[#111827]">Enter 6-Digit OTP</h3>
              <p className="text-xs text-[#6B7280]">
                Sent to <span className="font-bold text-[#111827]">+91 {contact}</span>
              </p>
            </div>

            <div className="flex justify-center gap-2 py-2">
              {otp.map((digit, idx) => (
                <input
                  key={idx}
                  id={`otp-${idx}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digit && idx > 0) {
                      const prev = document.getElementById(`otp-${idx - 1}`);
                      if (prev) prev.focus();
                    }
                  }}
                  className="w-11 h-12 text-center text-lg font-black bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#111827] transition-all"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={isVerifyingOtp || otp.join("").length < 6}
              className="w-full h-11 bg-[#F5B800] hover:bg-[#E0A800] disabled:opacity-50 disabled:cursor-not-allowed text-[#101828] font-extrabold text-sm rounded-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isVerifyingOtp ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#101828] border-t-transparent rounded-full animate-spin" />
                  <span>Verifying OTP...</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; Continue</span>
                  <CheckCircle2 size={16} />
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setError("");
                }}
                className="text-[#6B7280] hover:text-[#111827] font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={13} /> Change Contact
              </button>

              {timer > 0 ? (
                <span className="text-slate-400 font-bold">Resend in {timer}s</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isSendingOtp}
                  className="text-[#111827] font-extrabold flex items-center gap-1 cursor-pointer hover:underline"
                >
                  <RotateCcw size={12} /> Resend OTP
                </button>
              )}
            </div>
          </form>
        )}

        {/* Google Sign-In */}
        {step === "phone" && <GoogleAuthButton />}

        {/* Sign up link */}
        <p className="text-center text-xs text-[#6B7280] font-medium pt-1">
          New to FillCarts?{" "}
          <Link to="/register" className="text-[#111827] font-bold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
