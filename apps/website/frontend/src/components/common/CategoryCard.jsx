import React from "react";
import CategoryTile from "./CategoryTile.jsx";
import { getCategoryRoute, getCategoryImage } from "../../lib/config/shopByCategory.js";

/**
 * Reusable CategoryCard Component
 * Delegates rendering to the shared CategoryTile so Home, Category, and Store tiles
 * share exact Figma styling, image containment, and neutral fallbacks.
 */
export default function CategoryCard({
  category,
  index = 0,
  backendCategories = [],
  className = "",
}) {
  if (!category) return null;

  const position = category.position || index + 1;
  const label = category.label || category.name || "Category";
  const bgColor = category.colorToken || `var(--cat-${position}, ${category.color || "#EDF7E8"})`;
  const linkTo = category.to || getCategoryRoute(category, backendCategories);
  const image =
    category.image ||
    category.img ||
    category.imageUrl ||
    getCategoryImage(category, backendCategories);

  return (
    <CategoryTile
      title={label}
      image={image}
      index={index}
      to={linkTo}
      bgColor={bgColor}
      lines={category.lines}
      className={className}
    />
  );
}
