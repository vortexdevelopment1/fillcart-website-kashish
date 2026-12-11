import React from "react";
import { Link } from "react-router-dom";
import Logo from "../../components/common/Logo.jsx";
import authVector from "../../assets/vector/Vector.svg";

/**
 * Full-page 50/50 split layout for Customer Login and Registration pages.
 * Left half displays the doorway delivery vector on warm cream (#FFFDF4);
 * right half displays the clean white form column.
 */
export default function AuthSplitLayout({ children }) {
  return (
    <div
      className="min-h-screen lg:h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-white text-[#111827] overflow-x-hidden lg:overflow-hidden"
      style={{ fontFamily: "'Manrope', sans-serif" }}
    >
      {/* Left Half: Vector Illustration */}
      <aside className="hidden lg:flex items-center justify-center bg-[#FFFDF4] p-2 overflow-hidden">
        <img
          src={authVector}
          alt="FillCarts delivery partner at doorstep illustration"
          className="w-full max-w-[680px] max-h-[96vh] h-auto object-contain scale-110 select-none"
        />
      </aside>

      {/* Right Half: Clean Form Column */}
      <main className="flex flex-col items-center justify-center bg-white px-6 sm:px-10 py-6 lg:py-4 min-h-screen lg:min-h-0">
        <div className="w-full max-w-[400px] space-y-3.5">
          <div>
            <Logo />
          </div>

          {children}

          <p className="text-[11px] text-[#9CA3AF] text-center pt-1 leading-relaxed">
            By continuing, you agree to our{" "}
            <Link to="/terms" className="text-[#4B5563] font-semibold hover:underline">
              Terms of Service
            </Link>{" "}
            &amp;{" "}
            <Link to="/privacy" className="text-[#4B5563] font-semibold hover:underline">
              Privacy Policy
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
