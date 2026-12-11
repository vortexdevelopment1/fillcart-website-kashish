import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";

/**
 * Palette background colours by position (repeat for more).
 */
export const TILE_BACKGROUNDS = [
  "#FFF3EB",
  "#FFF8E8",
  "#FFF4E6",
  "#F0F8E8",
  "#F2F3F6",
  "#FFF0F0",
  "#FFF3E9",
  "#FFF3E9",
  "#FFF3E9",
];

/** Safe URI encoder avoiding double-encoding */
function safeEncodeURI(path) {
  if (!path || typeof path !== "string") return "";
  try {
    return encodeURI(decodeURI(path.trim()));
  } catch {
    return encodeURI(path.trim());
  }
}

function isPlaceholderBasketUrl(url) {
  if (!url || typeof url !== "string") return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.includes("category-fallback.png");
}

/**
 * Shared CategoryTile Component (Figma Specification)
 *
 * Used across Category pages, Store Detail pages, and Home (via CategoryCard).
 * - Rounded 24px pastel tile, uniform fixed height, flex-col layout (never overlapping)
 * - Fixed 56px (mobile) / 64px (sm+) centered object-contain image with mix-blend-multiply
 * - Small neutral 56/64px initial fallback when image is missing or fails to load (no basket image)
 * - Category label below image: 12px/14px semibold, centered, max 2 lines
 */
export default function CategoryTile({
  title,
  image,
  index = 0,
  isSelected = false,
  onClick,
  to,
  bgColor,
  lines,
  className = "",
  ariaLabel,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [image]);

  const bg = bgColor || TILE_BACKGROUNDS[index % TILE_BACKGROUNDS.length];
  const labelText = title || "Category";
  const showFallback = imgFailed || isPlaceholderBasketUrl(image);
  const encodedImg = showFallback ? "" : safeEncodeURI(image);
  const fallbackInitial = labelText.trim().charAt(0).toUpperCase() || "C";

  const sharedStyle = {
    backgroundColor: bg,
    boxShadow: isSelected ? "0 0 0 2px #F5B800" : undefined,
    border: "none",
  };

  const commonClasses = `group relative w-full h-[138px] sm:h-[148.5px] rounded-[24px] sm:rounded-[32px] py-3 px-2.5 sm:py-3.5 sm:px-3 flex flex-col items-center justify-center gap-1.5 sm:gap-2 overflow-hidden text-center select-none cursor-pointer outline-none transition-all duration-200 ${
    isSelected
      ? ""
      : "hover:-translate-y-[2px] hover:shadow-[0_6px_16px_rgba(16,24,40,0.08)]"
  } focus-visible:outline-2 focus-visible:outline-[#F5B800] focus-visible:outline-offset-2 motion-reduce:transition-none motion-reduce:hover:transform-none ${className}`;

  const content = (
    <>
      {/* 1. Fixed Image Area (52-64px tall, up to 96px wide), contained & pastel-blended */}
      <div
        data-testid="category-tile-image-box"
        className="w-[78px] h-[52px] sm:w-[96px] sm:h-[64px] shrink-0 flex items-center justify-center overflow-hidden"
      >
        {showFallback ? (
          <div
            data-testid="category-tile-fallback"
            aria-hidden="true"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-black/[0.05] flex items-center justify-center text-[#344054]"
          >
            <span
              style={{ fontFamily: "'Inter', sans-serif" }}
              className="text-[18px] sm:text-[20px] font-bold leading-none select-none"
            >
              {fallbackInitial}
            </span>
          </div>
        ) : (
          <img
            src={encodedImg}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain object-center mix-blend-multiply brightness-[1.03] contrast-[1.04] block pointer-events-none select-none transition-transform duration-200 group-hover:scale-105 motion-reduce:transform-none"
          />
        )}
      </div>

      {/* 2. Label Below Image: strictly stacked below image box, max 2 lines */}
      <div
        data-testid="category-tile-label"
        className="w-full min-h-[32px] sm:min-h-[36px] flex items-center justify-center px-1 pointer-events-none shrink-0"
      >
        {Array.isArray(lines) && lines.length >= 2 ? (
          <span
            style={{
              fontFamily: "'Inter', sans-serif",
              color: "#0B1326",
              textWrap: "balance",
            }}
            className="font-bold text-[12px] sm:text-[13px] leading-[16px] sm:leading-[18px] max-w-[120px] text-center block"
          >
            {lines[0]}
            <br />
            {lines[1]}
          </span>
        ) : (
          <span
            style={{
              fontFamily: "'Inter', sans-serif",
              color: "#0B1326",
              textWrap: "balance",
            }}
            className="font-bold text-[12px] sm:text-[13px] leading-[16px] sm:leading-[18px] max-w-[120px] text-center line-clamp-2 block"
          >
            {labelText}
          </span>
        )}
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        data-testid="category-tile"
        to={to}
        aria-label={ariaLabel || `Shop ${labelText}`}
        style={sharedStyle}
        className={`${commonClasses} no-underline`}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      data-testid="category-tile"
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || `Shop ${labelText}`}
      aria-pressed={isSelected ? "true" : "false"}
      style={sharedStyle}
      className={commonClasses}
    >
      {content}
    </button>
  );
}
