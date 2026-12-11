import crypto from "node:crypto";
import type {
  PrismaClient,
  VendorDocumentType,
  ShopOwnershipType,
} from "../../../database/generated/client/client.js";

export class VendorOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findActiveCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        iconKey: true,
        subCategories: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: {
            id: true,
            categoryId: true,
            name: true,
            slug: true,
          },
        },
      },
    });
  }

  public async findOnboardingByUserId(userId: string) {
    return this.prisma.vendorProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, fullName: true, phone: true, displayEmail: true, status: true } },
        store: true,
        kyc: true,
        documents: {
          orderBy: { createdAt: "asc" },
        },
        bankAccounts: {
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
        },
      },
    });
  }

  public async ensureProfile(userId: string) {
    const existing = await this.findOnboardingByUserId(userId);
    if (existing) return existing;

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, fullName: true, phone: true },
    });

    await this.prisma.vendorProfile.create({
      data: {
        id: crypto.randomUUID(),
        userId: user.id,
        vendorCode: `VND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        ownerFullName: user.fullName,
        contactPhone: user.phone ?? "",
        onboardingStatus: "NOT_STARTED",
        onboardingStep: 1,
      },
    });

    return (await this.findOnboardingByUserId(userId))!;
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

  public async upsertBusinessInfo(params: {
    vendorId: string;
    storeName: string;
    ownerFullName: string;
    contactPhone: string;
    categoryIds: string[];
    subCategoryIds: string[];
    nextStep: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const vp = await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: {
          ownerFullName: params.ownerFullName,
          contactPhone: params.contactPhone,
          onboardingStatus: "IN_PROGRESS",
          onboardingStep: params.nextStep,
        },
        select: { userId: true },
      });

      await tx.user.update({
        where: { id: vp.userId },
        data: { fullName: params.ownerFullName },
      });

      return tx.store.upsert({
        where: { vendorId: params.vendorId },
        create: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          storeName: params.storeName,
          categoryIds: params.categoryIds,
          subCategoryIds: params.subCategoryIds,
          isOnline: false,
        },
        update: {
          storeName: params.storeName,
          categoryIds: params.categoryIds,
          subCategoryIds: params.subCategoryIds,
        },
      });
    });
  }

  public async upsertStoreDetails(params: {
    vendorId: string;
    defaultStoreName: string;
    shopAddress: string;
    city: string;
    pinCode: string;
    latitude?: number;
    longitude?: number;
    shopPhotoUrl: string;
    isOnline: boolean;
    nextStep: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: {
          onboardingStatus: "IN_PROGRESS",
          onboardingStep: params.nextStep,
        },
      });

      return tx.store.upsert({
        where: { vendorId: params.vendorId },
        create: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          storeName: params.defaultStoreName,
          shopAddress: params.shopAddress,
          city: params.city,
          pinCode: params.pinCode,
          latitude: params.latitude,
          longitude: params.longitude,
          shopPhotoUrl: params.shopPhotoUrl,
          isOnline: params.isOnline,
          categoryIds: [],
          subCategoryIds: [],
        },
        update: {
          shopAddress: params.shopAddress,
          city: params.city,
          pinCode: params.pinCode,
          latitude: params.latitude,
          longitude: params.longitude,
          shopPhotoUrl: params.shopPhotoUrl,
          isOnline: params.isOnline,
        },
      });
    });
  }

  public async findKycByPanHash(panHash: string) {
    return this.prisma.vendorKyc.findUnique({
      where: { panHash },
      select: { vendorId: true },
    });
  }

  public async upsertPanKyc(params: {
    vendorId: string;
    panNumberMasked: string;
    panHash: string;
    nextStep: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: { onboardingStep: params.nextStep },
      });

      return tx.vendorKyc.upsert({
        where: { vendorId: params.vendorId },
        create: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          panNumberMasked: params.panNumberMasked,
          panHash: params.panHash,
          panVerified: true,
        },
        update: {
          panNumberMasked: params.panNumberMasked,
          panHash: params.panHash,
          panVerified: true,
        },
      });
    });
  }

  public async upsertAadhaarChallenge(params: {
    vendorId: string;
    aadhaarLast4: string;
    aadhaarHash: string;
    frontImageUrl: string;
    backImageUrl: string;
    challengeId: string;
  }) {
    return this.prisma.vendorKyc.upsert({
      where: { vendorId: params.vendorId },
      create: {
        id: crypto.randomUUID(),
        vendorId: params.vendorId,
        aadhaarLast4: params.aadhaarLast4,
        aadhaarHash: params.aadhaarHash,
        aadhaarFrontUrl: params.frontImageUrl,
        aadhaarBackUrl: params.backImageUrl,
        aadhaarChallengeId: params.challengeId,
        aadhaarVerified: false,
      },
      update: {
        aadhaarLast4: params.aadhaarLast4,
        aadhaarHash: params.aadhaarHash,
        aadhaarFrontUrl: params.frontImageUrl,
        aadhaarBackUrl: params.backImageUrl,
        aadhaarChallengeId: params.challengeId,
        aadhaarVerified: false,
      },
    });
  }

  public async markAadhaarVerified(vendorId: string, nextStep: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorProfile.update({
        where: { id: vendorId },
        data: { onboardingStep: nextStep },
      });

      return tx.vendorKyc.update({
        where: { vendorId },
        data: {
          aadhaarVerified: true,
          aadhaarChallengeId: null,
        },
      });
    });
  }

  public async upsertDocument(params: {
    vendorId: string;
    documentType: VendorDocumentType;
    ownershipType?: ShopOwnershipType;
    fileUrl: string;
    fileKey?: string;
    fileName?: string;
    nextStep: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: { onboardingStep: params.nextStep },
      });

      return tx.vendorDocument.upsert({
        where: {
          vendorId_documentType: {
            vendorId: params.vendorId,
            documentType: params.documentType,
          },
        },
        create: {
          id: crypto.randomUUID(),
          vendorId: params.vendorId,
          documentType: params.documentType,
          ownershipType: params.ownershipType ?? null,
          fileUrl: params.fileUrl,
          fileKey: params.fileKey ?? null,
          fileName: params.fileName ?? null,
          status: "PENDING",
          rejectionReason: null,
        },
        update: {
          ownershipType: params.ownershipType ?? null,
          fileUrl: params.fileUrl,
          fileKey: params.fileKey ?? null,
          fileName: params.fileName ?? null,
          status: "PENDING",
          rejectionReason: null,
        },
      });
    });
  }

  public async upsertDefaultBankAccount(params: {
    vendorId: string;
    bankName: string;
    accountHolderName: string;
    accountNumberLast4: string;
    accountNumberEncrypted: string;
    ifscCode: string;
    nextStep: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.vendorProfile.update({
        where: { id: params.vendorId },
        data: { onboardingStep: params.nextStep },
      });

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
      });
    });
  }

  public async markSubmittedForVerification(vendorId: string) {
    return this.prisma.vendorProfile.update({
      where: { id: vendorId },
      data: {
        agreedToTerms: true,
        agreedAt: new Date(),
        onboardingStatus: "PENDING_REVIEW",
        onboardingStep: 5,
      },
    });
  }
}
