import { Router, type RequestHandler } from "express";
import type { CatalogController } from "../controllers/catalog.controller.js";

export function createCatalogRouter(
  controller: CatalogController,
  authenticateCustomer: RequestHandler
): Router {
  const router = Router();

  // Public storefront endpoints
  router.get("/catalog/home", controller.getHomeFeed);
  router.get("/categories", controller.listCategories);
  router.get("/categories/:categoryId/products", controller.listProductsByCategory);
  router.get("/brands", controller.listBrands);
  router.get("/brands/:brandId/products", controller.listProductsByBrand);
  router.get("/products", controller.listProducts);
  router.get("/products/:productId", controller.getProductById);
  router.get("/search", controller.search);
  router.get("/search/suggestions", controller.getSearchSuggestions);
  router.get("/stores/:storeId", controller.getStoreById);

  // Authenticated wishlist endpoints
  router.use("/wishlist", authenticateCustomer);
  router.get("/wishlist", controller.getWishlist);
  router.post("/wishlist", controller.addToWishlist);
  router.delete("/wishlist/:productId", controller.removeFromWishlist);

  return router;
}
