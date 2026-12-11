import React from "react";
import { X, CheckCircle2, Clock, ExternalLink } from "lucide-react";
import { Button, Card } from "./ui/index.js";

/**
 * Shared blurred-backdrop popup modal for Rider and Vendor partner applications.
 */
export function PartnerApplicationModal({
  isOpen,
  onClose,
  icon: Icon,
  title,
  subtitle,
  children,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-[#111925]/55 backdrop-blur-sm z-[9999] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
    >
      <div className="relative w-full max-w-[680px] bg-white rounded-[24px] p-5 sm:p-8 shadow-[0_24px_70px_rgba(15,23,42,0.22)] border border-[#E7E8E5] my-auto space-y-6">
        {/* Header with top-right cross button */}
        <div className="flex items-start justify-between gap-4 border-b-[0.8px] border-[#E7E8E5] pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {Icon && <Icon size={20} className="text-[#F5B800] shrink-0" />}
              <h2 className="text-lg sm:text-xl font-extrabold text-[#101828]">
                {title}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#667085]">{subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close popup"
            className="w-9 h-9 rounded-full bg-[#F4F5F8] hover:bg-[#ECEEF2] text-[#101828] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

/**
 * Shared 10-digit mobile number input with visible country code prefix (+91).
 */
export function PartnerPhoneInput({
  label = "Mobile Number",
  value,
  onChange,
  required = true,
  countryCode = "+91",
}) {
  const inputId = React.useId();

  return (
    <div className="w-full text-left">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-[12px] font-bold text-[#101828] mb-1.5"
          style={{ fontFamily: "var(--font-sans, 'Manrope', sans-serif)" }}
        >
          {label} {required && <span className="text-[#B42318]">*</span>}
        </label>
      )}
      <div className="flex items-center h-[40px] rounded-full bg-[#F4F5F8] border-[0.8px] border-[#E7E8E5] overflow-hidden focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F5B800] focus-within:border-[#F5B800] transition-all duration-150">
        <span className="px-3.5 h-full flex items-center text-[13px] font-bold text-[#101828] border-r border-[#D0D5DD] bg-[#ECEEF2]/60 select-none shrink-0">
          {countryCode}
        </span>
        <input
          id={inputId}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          pattern="\d{10}"
          required={required}
          placeholder="10-digit mobile number"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
          className="w-full min-w-0 h-full bg-transparent px-3.5 text-[13px] text-[#101828] placeholder-[#667085] focus:outline-hidden"
        />
      </div>
    </div>
  );
}

/**
 * Shared submission success view rendered inside the popup with an approval timeframe chip.
 */
export function PartnerSuccessView({
  heading,
  description,
  approvalChipText,
  portalUrl,
  portalLabel,
  resetLabel,
  onReset,
}) {
  return (
    <div className="py-6 text-center space-y-4">
      <div className="w-14 h-14 rounded-full bg-[#EDF7E8] text-[#16803C] flex items-center justify-center mx-auto">
        <CheckCircle2 size={32} />
      </div>

      <div className="space-y-1.5">
        <h3 className="text-lg font-extrabold text-[#101828]">{heading}</h3>
        <p className="text-xs sm:text-sm text-[#667085] max-w-md mx-auto">
          {description}
        </p>
      </div>

      {/* Approval timeframe chip above action buttons */}
      <div className="flex justify-center pt-1">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFF8E1] border border-[#F5B800]/45 text-[#936D00] text-xs font-bold">
          <Clock size={14} className="shrink-0 text-[#D49400]" />
          <span>{approvalChipText}</span>
        </span>
      </div>

      <div className="pt-1 flex flex-wrap justify-center gap-3">
        <a
          href={portalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 h-[40px] px-6 rounded-full bg-[#F5B800] text-[#101828] font-extrabold text-sm hover:bg-[#E0A800] transition-colors"
        >
          <span>{portalLabel}</span>
          <ExternalLink size={14} />
        </a>
        <Button variant="secondary" size={40} onClick={onReset}>
          {resetLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * Shared centered CTA card on the Rider and Vendor pages to reopen the application popup.
 */
export function PartnerLaunchCard({ icon: Icon, title, subtitle, buttonLabel, onOpen }) {
  return (
    <div className="max-w-[720px] mx-auto w-full">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#FFF4DA] border border-[#F5B800]/35 text-[#D49400] flex items-center justify-center">
            {Icon && <Icon size={24} />}
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#101828]">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-[#667085] leading-relaxed">
              {subtitle}
            </p>
          </div>
          <div className="pt-1">
            <Button type="button" variant="primary" size={44} onClick={onOpen}>
              {buttonLabel}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
