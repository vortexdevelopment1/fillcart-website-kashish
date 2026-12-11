import React from "react";
import { LogOut } from "lucide-react";

/**
 * Shared FillCarts-themed logout confirmation modal.
 */
export default function LogoutConfirmModal({ isOpen, isLoggingOut, onCancel, onConfirm }) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-[#111925]/55 backdrop-blur-xs z-[99999] flex items-center justify-center p-4"
      style={{ fontFamily: "'Manrope', sans-serif" }}
    >
      <div className="bg-white rounded-[24px] w-full max-w-[calc(100vw-32px)] sm:max-w-[380px] p-6 shadow-[0_20px_60px_rgba(15,23,42,0.14)] relative text-center border border-[#ECEEF2]">
        <div className="w-12 h-12 rounded-full bg-[#FFF8E1] border border-[#FEC201]/40 text-[#D49400] flex items-center justify-center mx-auto mb-3.5">
          <LogOut size={21} />
        </div>

        <h3 className="text-lg font-extrabold text-[#111925] tracking-tight">
          Log out of FillCarts?
        </h3>
        <p className="text-xs text-[#6B7280] font-medium mt-1.5 mb-6 leading-relaxed">
          You will need to sign back in to access your saved orders, cart, and delivery addresses.
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-11 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F4F5F8] text-[#111925] text-[13px] font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoggingOut}
            className="flex-1 h-11 rounded-full bg-[#FFD12E] hover:bg-[#FEC201] text-[#111925] text-[13px] font-extrabold shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoggingOut ? "Logging out..." : "Yes, Log Out"}
          </button>
        </div>
      </div>
    </div>
  );
}
