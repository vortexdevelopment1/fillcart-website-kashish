import { BadRequestError, NotFoundError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CatalogRepository } from "../repositories/catalog.repository.js";

export class CatalogService {
  constructor(private readonly repo: CatalogRepository) {}

  async getHomeFeed() {
    return this.repo.getHomeFeed();
  }

  async listCategories() {
    return this.repo.listCategories();
  }

  async listProductsByCategory(categoryId: string, page?: number, limit?: number) {
    return this.repo.listProductsByCategory(categoryId, page, limit);
  }

  async listBrands() {
    return this.repo.listBrands();
  }

  async listProductsByBrand(brand: string, page?: number, limit?: number) {
    return this.repo.listProductsByBrand(brand, page, limit);
  }

  async listProducts(page?: number, limit?: number) {
    return this.repo.listProducts(page, limit);
  }

  async getProductById(productId: string) {
    const product = await this.repo.getProductById(productId);
    if (!product) {
      throw new NotFoundError("Product not found", ERROR_CODES.NOT_FOUND);
    }
    return product;
  }

  async search(query: string, limit?: number) {
    if (!query || !query.trim()) {
      throw new BadRequestError("Search query 'q' is required", ERROR_CODES.VALIDATION_ERROR);
    }
    return this.repo.search(query.trim(), limit);
  }

  async getSearchSuggestions(query: string) {
    return this.repo.getSearchSuggestions(query.trim());
  }

  async getStoreById(storeId: string) {
    const store = await this.repo.getStoreById(storeId);
    if (!store) {
      throw new NotFoundError("Store not found", ERROR_CODES.NOT_FOUND);
    }
    return store;
  }

  async getWishlist(userId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.getWishlist(customerId);
  }

  async addToWishlist(userId: string, productId: string) {
    if (!productId) {
      throw new BadRequestError("productId is required", ERROR_CODES.VALIDATION_ERROR);
    }
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    return this.repo.addToWishlist(customerId, productId);
  }

  async removeFromWishlist(userId: string, productId: string) {
    const customerId = await this.repo.ensureCustomerProfileId(userId);
    await this.repo.removeFromWishlist(customerId, productId);
    return { removed: true };
  }
}
