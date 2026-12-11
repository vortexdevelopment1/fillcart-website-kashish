import { NotFoundError, ValidationError } from "../../../errors/app-error.js";
import { VendorProfileRepository } from "../repositories/vendor-profile.repository.js";
import { encryptVendorSecret } from "../utils/vendor-crypto.js";

const VENDOR_FAQS = [
  {
    id: "faq-orders-accept",
    category: "Orders & Packing",
    question: "How long do I have to accept an incoming order?",
    answer:
      "You should accept incoming orders before the alert countdown expires to avoid automatic cancellation and maintain your fulfillment score.",
  },
  {
    id: "faq-orders-handover",
    category: "Orders & Packing",
    question: "How does rider handover OTP verification work?",
    answer:
      "Once all items are packed and the order is marked Ready for Pickup, enter the 4-digit handover OTP shared by the Fillcart delivery partner to complete handover.",
  },
  {
    id: "faq-payouts-schedule",
    category: "Payouts & Settlements",
    question: "When are my store earnings available for withdrawal?",
    answer:
      "Completed orders immediately credit your pending/available balance after applicable platform commission. You can request instant or scheduled payouts from the Earnings tab.",
  },
  {
    id: "faq-bank-change",
    category: "Payouts & Settlements",
    question: "How do I update my payout bank account?",
    answer:
      "Go to Profile > Bank Details and submit your new account number and IFSC code. New withdrawals will automatically route to your updated default account.",
  },
  {
    id: "faq-inventory-alerts",
    category: "Inventory & Catalog",
    question: "How do low-stock and expiry alerts work?",
    answer:
      "Configure store-wide or per-product low-stock thresholds and expiry lead days under Inventory Alert Settings to get notified before items go out of stock.",
  },
  {
    id: "faq-kyc-verification",
    category: "Account & KYC",
    question: "How long does store verification take after onboarding?",
    answer:
      "Verification reviews typically complete within 24-48 hours. If any document needs correction, you will see exact fix instructions on the verification status screen.",
  },
] as const;

export class VendorProfileService {
  constructor(
    private readonly repo: VendorProfileRepository,
    private readonly kycSecret: string
  ) {}

  private encryptSecret(plainText: string): string {
    return encryptVendorSecret(this.kycSecret, plainText);
  }

  private serializeBankAccount(account: {
    id: string;
    bankName: string;
    accountHolderName: string;
    accountNumberLast4: string;
    ifscCode: string;
    isVerified: boolean;
    isDefault: boolean;
    createdAt: Date;
  }) {
    return {
      id: account.id,
      bankName: account.bankName,
      accountHolderName: account.accountHolderName,
      accountNumberLast4: account.accountNumberLast4,
      maskedAccountNumber: `XXXX XXXX ${account.accountNumberLast4}`,
      ifscCode: account.ifscCode,
      isVerified: account.isVerified,
      isDefault: account.isDefault,
      createdAt: account.createdAt.toISOString(),
    };
  }

  private async requireProfile(userId: string) {
    const profile = await this.repo.findProfileByUserId(userId);
    if (!profile) {
      throw new NotFoundError("Vendor profile");
    }
    return profile;
  }

  private serializeProfile(profile: NonNullable<Awaited<ReturnType<VendorProfileRepository["findProfileByUserId"]>>>) {
    const defaultBank = profile.bankAccounts.find((b) => b.isDefault) ?? profile.bankAccounts[0];
    return {
      vendorId: profile.id,
      vendorCode: profile.vendorCode,
      ownerName: profile.ownerFullName,
      storeName: profile.store?.storeName ?? null,
      phone: profile.contactPhone || profile.user.phone,
      alternatePhone: profile.alternatePhone,
      email: profile.businessEmail ?? profile.user.displayEmail ?? null,
      avatarUrl: profile.avatarUrl,
      onboardingStatus: profile.onboardingStatus,
      kycVerified: Boolean(profile.kyc?.panVerified && profile.kyc?.aadhaarVerified),
      store: profile.store
        ? {
            id: profile.store.id,
            storeName: profile.store.storeName,
            city: profile.store.city,
            isOnline: profile.store.isOnline,
            rating: Number(profile.store.rating),
            shopPhotoUrl: profile.store.shopPhotoUrl,
          }
        : null,
      defaultBankAccount: defaultBank ? this.serializeBankAccount(defaultBank) : null,
    };
  }

  public async getProfile(userId: string) {
    const profile = await this.requireProfile(userId);
    return { profile: this.serializeProfile(profile) };
  }

  public async updateProfile(
    userId: string,
    input: {
      ownerName: string;
      storeName: string;
      phone?: string;
      email?: string;
      avatarUrl?: string;
    }
  ) {
    const existing = await this.requireProfile(userId);
    const updated = await this.repo.updateProfileAndStore({
      userId,
      vendorId: existing.id,
      hasStore: Boolean(existing.store),
      ownerName: input.ownerName,
      storeName: input.storeName,
      phone: input.phone,
      email: input.email,
      avatarUrl: input.avatarUrl,
    });
    if (!updated) {
      throw new NotFoundError("Vendor profile");
    }
    return { profile: this.serializeProfile(updated) };
  }

  public async getStoreBusinessDetails(storeId: string) {
    const details = await this.repo.findStoreBusinessDetails(storeId);
    if (!details) {
      throw new NotFoundError("Store");
    }

    const { store, categories, subCategories } = details;
    return {
      storeId: store.id,
      vendorCode: store.vendor.vendorCode,
      shopName: store.storeName,
      shopAddress: store.shopAddress,
      city: store.city,
      pinCode: store.pinCode,
      shopPhotoUrl: store.shopPhotoUrl,
      isOnline: store.isOnline,
      closingTime: store.closingTime,
      categoryIds: store.categoryIds,
      subCategoryIds: store.subCategoryIds,
      categories,
      subCategories,
      businessMobile: store.vendor.contactPhone,
      alternateMobile: store.vendor.alternatePhone,
      businessEmail: store.vendor.businessEmail,
      onboardingStatus: store.vendor.onboardingStatus,
      documents: store.vendor.documents,
    };
  }

  public async updateStoreBusinessDetails(
    storeId: string,
    vendorId: string,
    input: {
      shopName: string;
      categoryIds: string[];
      subCategoryIds: string[];
      businessMobile?: string;
      alternateMobile?: string;
      businessEmail?: string;
    }
  ) {
    const uniqueCatIds = Array.from(new Set(input.categoryIds));
    const uniqueSubIds = Array.from(new Set(input.subCategoryIds));

    const validCats = await this.repo.findValidCategoryIds(uniqueCatIds);
    const invalidCats = uniqueCatIds.filter((id) => !validCats.has(id));
    if (invalidCats.length > 0) {
      throw new ValidationError("One or more selected categories are invalid", [
        { field: "body.categoryIds", message: `Invalid category IDs: ${invalidCats.join(", ")}` },
      ]);
    }

    const validSubs = await this.repo.findValidSubCategoryIds(uniqueSubIds, uniqueCatIds);
    const invalidSubs = uniqueSubIds.filter((id) => !validSubs.has(id));
    if (invalidSubs.length > 0) {
      throw new ValidationError("One or more selected sub-categories are invalid", [
        {
          field: "body.subCategoryIds",
          message: `Invalid subCategory IDs: ${invalidSubs.join(", ")}`,
        },
      ]);
    }

    await this.repo.updateStoreBusinessDetails({
      storeId,
      vendorId,
      shopName: input.shopName,
      categoryIds: uniqueCatIds,
      subCategoryIds: uniqueSubIds,
      businessMobile: input.businessMobile,
      alternateMobile: input.alternateMobile,
      businessEmail: input.businessEmail,
    });

    return this.getStoreBusinessDetails(storeId);
  }

  public async getBankAccounts(userId: string) {
    const profile = await this.requireProfile(userId);
    const accounts = await this.repo.listBankAccounts(profile.id);
    return {
      bankAccounts: accounts.map((a) => this.serializeBankAccount(a)),
    };
  }

  public async upsertDefaultBankAccount(
    userId: string,
    input: {
      bankName: string;
      accountHolderName: string;
      accountNumber: string;
      ifscCode: string;
    }
  ) {
    const profile = await this.requireProfile(userId);
    const created = await this.repo.upsertDefaultBankAccount({
      vendorId: profile.id,
      bankName: input.bankName,
      accountHolderName: input.accountHolderName,
      accountNumberLast4: input.accountNumber.slice(-4),
      accountNumberEncrypted: this.encryptSecret(input.accountNumber),
      ifscCode: input.ifscCode.toUpperCase(),
    });

    return { bankAccount: this.serializeBankAccount(created) };
  }

  public async getNotifications(userId: string, page: number, limit: number) {
    const profile = await this.requireProfile(userId);
    const { items, total, unreadCount } = await this.repo.listNotifications(
      profile.id,
      page,
      limit
    );

    return {
      unreadCount,
      items: items.map((n) => ({
        id: n.id,
        title: n.title,
        subtitle: n.subtitle,
        category: n.category,
        isRead: n.isRead,
        createdAt: n.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public async markAllNotificationsRead(userId: string) {
    const profile = await this.requireProfile(userId);
    return this.repo.markAllNotificationsRead(profile.id);
  }

  public async getNotificationPreferences(userId: string) {
    const profile = await this.requireProfile(userId);
    const prefs = await this.repo.getNotificationPreferences(profile.id);
    return {
      preferences: {
        enableNotification: prefs?.enableNotification ?? true,
        orders: prefs?.orders ?? true,
        payoutsAndEarnings: prefs?.payoutsAndEarnings ?? true,
        accountAndVerification: prefs?.accountAndVerification ?? true,
        announcements: prefs?.announcements ?? true,
      },
    };
  }

  public async updateNotificationPreferences(
    userId: string,
    prefs: {
      enableNotification?: boolean;
      orders?: boolean;
      payoutsAndEarnings?: boolean;
      accountAndVerification?: boolean;
      announcements?: boolean;
    }
  ) {
    const profile = await this.requireProfile(userId);
    const updated = await this.repo.upsertNotificationPreferences(profile.id, prefs);
    return {
      preferences: {
        enableNotification: updated.enableNotification,
        orders: updated.orders,
        payoutsAndEarnings: updated.payoutsAndEarnings,
        accountAndVerification: updated.accountAndVerification,
        announcements: updated.announcements,
      },
    };
  }

  public getSupportFaqs() {
    return {
      faqs: [...VENDOR_FAQS],
      support: {
        email: "vendorsupport@fillcart.in",
        hours: "8:00 AM - 10:00 PM IST",
      },
    };
  }
}
