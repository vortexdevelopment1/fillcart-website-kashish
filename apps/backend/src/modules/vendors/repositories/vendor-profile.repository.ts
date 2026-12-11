import crypto from "node:crypto";
import type { PrismaClient } from "../../../database/generated/client/client.js";

export class VendorProfileRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findProfileByUserId(userId: string) {
    return this.prisma.vendorProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            displayEmail: true,
            status: true,
          },
        },
        store: true,
        kyc: {
          select: {
            panNumberMasked: true,
            panVerified: true,
            aadhaarLast4: true,
            aadhaarVerified: true,
          },
        },
        bankAccounts: {
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            bankName: true,
            accountHolderName: true,
            accountNumberLast4: true,
            ifscCode: true,
            isVerified: true,
            isDefault: true,
            createdAt: true,
          },
        },
      },
    });
  }

  public async updateProfileAndStore(params: {
    userId: string;
    vendorId: string;
    hasStore: boolean;
    ownerName: string;
    storeName: string;
    phone?: string;
    email?: string;
    avatarUrl?: string;
  }) {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: params.userId },
        data: {
          fullName: params.ownerName,
          ...(params.email !== undefined ? { displayEmail: params.email } : {}),
        },
      });

      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: {
          ownerFullName: params.ownerName,
          ...(params.phone !== undefined ? { contactPhone: params.phone } : {}),
          ...(params.email !== undefined ? { businessEmail: params.email } : {}),
          ...(params.avatarUrl !== undefined ? { avatarUrl: params.avatarUrl } : {}),
        },
      });

      if (params.hasStore) {
        await tx.store.update({
          where: { vendorId: params.vendorId },
          data: {
            storeName: params.storeName,
          },
        });
      }
    });

    return this.findProfileByUserId(params.userId);
  }

  public async findStoreBusinessDetails(storeId: string) {
    const store = await this.prisma.store.findUnique({
      where: { id: storeId },
      include: {
        vendor: {
          select: {
            id: true,
            vendorCode: true,
            ownerFullName: true,
            contactPhone: true,
            alternatePhone: true,
            businessEmail: true,
            onboardingStatus: true,
            documents: {
              select: {
                documentType: true,
                status: true,
                fileName: true,
              },
            },
          },
        },
      },
    });

    if (!store) return null;

    const [categories, subCategories] = await Promise.all([
      store.categoryIds.length > 0
        ? this.prisma.category.findMany({
            where: { id: { in: store.categoryIds } },
            select: { id: true, name: true, slug: true },
          })
        : Promise.resolve([]),
      store.subCategoryIds.length > 0
        ? this.prisma.subCategory.findMany({
            where: { id: { in: store.subCategoryIds } },
            select: { id: true, categoryId: true, name: true, slug: true },
          })
        : Promise.resolve([]),
    ]);

    return { store, categories, subCategories };
  }

  public async findValidCategoryIds(categoryIds: string[]): Promise<Set<string>> {
    const rows = await this.prisma.category.findMany({
      where: { id: { in: categoryIds }, isActive: true },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  public async findValidSubCategoryIds(
    subCategoryIds: string[],
    allowedCategoryIds: string[]
  ): Promise<Set<string>> {
    const rows = await this.prisma.subCategory.findMany({
      where: {
        id: { in: subCategoryIds },
        categoryId: { in: allowedCategoryIds },
        isActive: true,
      },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  public async updateStoreBusinessDetails(params: {
    storeId: string;
    vendorId: string;
    shopName: string;
    categoryIds: string[];
    subCategoryIds: string[];
    businessMobile?: string;
    alternateMobile?: string;
    businessEmail?: string;
  }) {
    await this.prisma.$transaction(async (tx) => {
      await tx.store.update({
        where: { id: params.storeId },
        data: {
          storeName: params.shopName,
          categoryIds: params.categoryIds,
          subCategoryIds: params.subCategoryIds,
        },
      });

      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: {
          ...(params.businessMobile !== undefined
            ? { contactPhone: params.businessMobile }
            : {}),
          ...(params.alternateMobile !== undefined
            ? { alternatePhone: params.alternateMobile === "" ? null : params.alternateMobile }
            : {}),
          ...(params.businessEmail !== undefined
            ? { businessEmail: params.businessEmail === "" ? null : params.businessEmail }
            : {}),
        },
      });
    });

    return this.findStoreBusinessDetails(params.storeId);
  }

  public async listBankAccounts(vendorId: string) {
    return this.prisma.vendorBankAccount.findMany({
      where: { vendorId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        bankName: true,
        accountHolderName: true,
        accountNumberLast4: true,
        ifscCode: true,
        isVerified: true,
        isDefault: true,
        createdAt: true,
      },
    });
  }

  public async upsertDefaultBankAccount(params: {
    vendorId: string;
    bankName: string;
    accountHolderName: string;
    accountNumberLast4: string;
    accountNumberEncrypted: string;
    ifscCode: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorBankAccount.updateMany({
        where: { vendorId: params.vendorId, isDefault: true },
        data: { isDefault: false },
      });

      return tx.vendorBankAccount.create({
        data: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          bankName: params.bankName,
          accountHolderName: params.accountHolderName,
          accountNumberLast4: params.accountNumberLast4,
          accountNumberEncrypted: params.accountNumberEncrypted,
          ifscCode: params.ifscCode,
          isVerified: true,
          isDefault: true,
        },
        select: {
          id: true,
          bankName: true,
          accountHolderName: true,
          accountNumberLast4: true,
          ifscCode: true,
          isVerified: true,
          isDefault: true,
          createdAt: true,
        },
      });
    });
  }

  public async listNotifications(vendorId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.vendorNotification.findMany({
        where: { vendorId },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          subtitle: true,
          category: true,
          isRead: true,
          createdAt: true,
        },
      }),
      this.prisma.vendorNotification.count({ where: { vendorId } }),
      this.prisma.vendorNotification.count({ where: { vendorId, isRead: false } }),
    ]);

    return { items, total, unreadCount };
  }

  public async markAllNotificationsRead(vendorId: string) {
    const res = await this.prisma.vendorNotification.updateMany({
      where: { vendorId, isRead: false },
      data: { isRead: true },
    });
    return { updatedCount: res.count };
  }

  public async getNotificationPreferences(vendorId: string) {
    return this.prisma.vendorNotificationPreference.findUnique({
      where: { vendorId },
    });
  }

  public async upsertNotificationPreferences(
    vendorId: string,
    prefs: {
      enableNotification?: boolean;
      orders?: boolean;
      payoutsAndEarnings?: boolean;
      accountAndVerification?: boolean;
      announcements?: boolean;
    }
  ) {
    return this.prisma.vendorNotificationPreference.upsert({
      where: { vendorId },
      create: {
        id: crypto.randomUUID(),
        vendorId,
        enableNotification: prefs.enableNotification ?? true,
        orders: prefs.orders ?? true,
        payoutsAndEarnings: prefs.payoutsAndEarnings ?? true,
        accountAndVerification: prefs.accountAndVerification ?? true,
        announcements: prefs.announcements ?? true,
      },
      update: {
        ...(prefs.enableNotification !== undefined
          ? { enableNotification: prefs.enableNotification }
          : {}),
        ...(prefs.orders !== undefined ? { orders: prefs.orders } : {}),
        ...(prefs.payoutsAndEarnings !== undefined
          ? { payoutsAndEarnings: prefs.payoutsAndEarnings }
          : {}),
        ...(prefs.accountAndVerification !== undefined
          ? { accountAndVerification: prefs.accountAndVerification }
          : {}),
        ...(prefs.announcements !== undefined
          ? { announcements: prefs.announcements }
          : {}),
      },
    });
  }
}
