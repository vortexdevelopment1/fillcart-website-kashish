/**
 * Store Section Tile Icon Mapping
 * Maps dynamic store section titles to static Cloudinary tile illustrations.
 */
import { imageMap } from "../config/imageMap.js";

const SECTION_TILE_RULES = [
  [/atta|grain|dal|rice|staple|flour/i, () => imageMap.categoryTile?.attaDalRice || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/categories/atta-dal-rice.svg"],
  [/oil|ghee|masala|spice|salt|condiment/i, () => imageMap.categoryTile?.oilGheeMasala || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688037/fillcart/categories/oil-ghee-masala.svg"],
  [/dry\s*fruit|breakfast|pantry|cereal|oats|other/i, () => imageMap.categoryTile?.dryFruitsBreakfast || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688031/fillcart/categories/dry-fruits-breakfast.svg"],
  [/fruit|veg|organic|leafy|herb|salad|grocery/i, () => imageMap.categoryTile?.fruitsVeggies || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688037/fillcart/categories/fruits-veggies.svg"],
  [/dairy|milk|butter|cheese|paneer|cream|curd|yogurt/i, () => imageMap.categoryTile?.dairy || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688041/fillcart/categories/dairy.svg"],
  [/egg|meat|fish|chicken/i, () => imageMap.categoryTile?.eggsMeatFish || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688032/fillcart/categories/eggs-meat-fish.svg"],
  [/snack|beverage|drink|tea|coffee|juice|savoury/i, () => imageMap.categoryTile?.snacksBeverages || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688051/fillcart/categories/snacks-beverages.svg"],
  [/biscuit|cookie|spread|packaged|ready\s*to\s*cook|noodle|bakery|bread|cake|sweet/i, () => imageMap.categoryTile?.biscuitsCookies || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688030/fillcart/categories/biscuits-cookies.svg"],
  [/clean|laundry|home\s*essential|household/i, () => imageMap.homeCategoryTile?.homeEssentials || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688042/fillcart/home/home-beauty.png"],
  [/bath|body|oral|hygiene|personal\s*care|daily\s*care/i, () => imageMap.homeCategoryTile?.dailyCare || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688044/fillcart/home/home-essentials.png"],
  [/skin|lip|beauty|hair/i, () => imageMap.homeCategoryTile?.beauty || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688047/fillcart/home/home-stationery.png"],
  [/electronic|audio|charger|cable|gadget|light/i, () => imageMap.homeCategoryTile?.electronics || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688045/fillcart/home/home-meat.png"],
  [/stationery|book|pen|paper|office/i, () => imageMap.homeCategoryTile?.stationery || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688044/fillcart/home/home-electronics.png"],
  [/pet/i, () => imageMap.homeCategoryTile?.petCare || "https://res.cloudinary.com/l44x18ko/image/upload/v1795688047/fillcart/home/home-sports.png"],
];

/** Tile image per store section title using imageMap */
export function getSectionTileImage(title) {
  if (!title) return null;
  const t = title.trim();
  const matched = SECTION_TILE_RULES.find(([pattern]) => pattern.test(t));
  return matched ? matched[1]() : null;
}
