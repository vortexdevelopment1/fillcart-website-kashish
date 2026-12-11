import type { IStorageService, UploadResult } from "../../../infrastructure/storage/index.js";
import type { OtpService } from "../../auth/services/otp.service.js";
import {
  BadRequestError,
  ConflictError,
  ValidationError,
  type FieldError,
} from "../../../errors/app-error.js";
import { VendorOnboardingRepository } from "../repositories/vendor-onboarding.repository.js";
import { encryptVendorSecret, hmacVendorDigest } from "../utils/vendor-crypto.js";
import type {
  VendorDocumentType,
  ShopOwnershipType,
} from "../../../database/generated/client/client.js";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export class VendorOnboardingService {
  constructor(
    private readonly repo: VendorOnboardingRepository,
    private readonly storage: IStorageService,
    private readonly otpService: OtpService,
    private readonly kycSecret: string
  ) {}

  private hmacDigest(purpose: string, value: string): string {
    return hmacVendorDigest(this.kycSecret, purpose, value);
  }

  private encryptSecret(plainText: string): string {
    return encryptVendorSecret(this.kycSecret, plainText);
  }

  private maskPan(pan: string): string {
    return `XXXXX${pan.slice(5)}`;
  }

  public async getCategories() {
    const categories = await this.repo.findActiveCategories();
    return { categories };
  }

  public async uploadAsset(
    userId: string,
    input: {
      folder: "store-photos" | "aadhaar" | "business-documents" | "products" | "avatars";
      fileName: string;
      mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
      base64Data: string;
    }
  ): Promise<UploadResult> {
    const profile = await this.repo.ensureProfile(userId);
    const cleaned = input.base64Data.replace(/^data:[^;]+;base64,/, "");
    const buffer = Buffer.from(cleaned, "base64");

    if (buffer.byteLength === 0) {
      throw new ValidationError("Uploaded file is empty", [
        { field: "body.base64Data", message: "Invalid or empty base64 payload" },
      ]);
    }
    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      throw new ValidationError("Uploaded file exceeds maximum 5 MB size limit", [
        { field: "body.base64Data", message: "File exceeds 5 MB limit" },
      ]);
    }

    return this.storage.uploadFile({
      buffer,
      fileName: input.fileName,
      mimeType: input.mimeType,
      folder: input.folder,
      ownerId: profile.id,
    });
  }

  public async getOnboardingStatus(userId: string) {
    const profile = await this.repo.ensureProfile(userId);
    const defaultBank = profile.bankAccounts[0] ?? null;

    return {
      vendorId: profile.id,
      vendorCode: profile.vendorCode,
      onboardingStatus: profile.onboardingStatus,
      onboardingStep: profile.onboardingStep,
      agreedToTerms: profile.agreedToTerms,
      completedSections: {
        businessInfo: Boolean(
          profile.store?.storeName &&
            profile.store.categoryIds.length > 0 &&
            profile.store.subCategoryIds.length > 0
        ),
        storeDetails: Boolean(
          profile.store?.shopAddress && profile.store.city && profile.store.pinCode
        ),
        pan: Boolean(profile.kyc?.panVerified),
        aadhaar: Boolean(profile.kyc?.aadhaarVerified),
        documents: profile.documents.length > 0,
        bankDetails: Boolean(defaultBank),
      },
      rejectionReasons: profile.rejectionReasons ?? [],
    };
  }

  public async updateBusinessInfo(
    userId: string,
    data: {
      storeName: string;
      ownerFullName: string;
      contactNumber?: string;
      categoryIds: string[];
      subCategoryIds: string[];
    }
  ) {
    const uniqueCatIds = Array.from(new Set(data.categoryIds));
    const uniqueSubIds = Array.from(new Set(data.subCategoryIds));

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

    const profile = await this.repo.ensureProfile(userId);
    const nextStep = Math.max(profile.onboardingStep, 2);

    const store = await this.repo.upsertBusinessInfo({
      vendorId: profile.id,
      storeName: data.storeName,
      ownerFullName: data.ownerFullName,
      contactPhone: data.contactNumber ?? profile.contactPhone,
      categoryIds: uniqueCatIds,
      subCategoryIds: uniqueSubIds,
      nextStep,
    });

    return {
      vendorId: profile.id,
      storeId: store.id,
      storeName: store.storeName,
      ownerFullName: data.ownerFullName,
      categoryIds: store.categoryIds,
      subCategoryIds: store.subCategoryIds,
      onboardingStep: nextStep,
    };
  }

  public async updateStoreDetails(
    userId: string,
    data: {
      shopAddress: string;
      city: string;
      pinCode: string;
      latitude?: number;
      longitude?: number;
      shopPhotoUrl: string;
      isOnline: boolean;
    }
  ) {
    const profile = await this.repo.ensureProfile(userId);
    const nextStep = Math.max(profile.onboardingStep, 3);

    const store = await this.repo.upsertStoreDetails({
      vendorId: profile.id,
      defaultStoreName: profile.store?.storeName || `${profile.ownerFullName}'s Store`,
      shopAddress: data.shopAddress,
      city: data.city,
      pinCode: data.pinCode,
      latitude: data.latitude,
      longitude: data.longitude,
      shopPhotoUrl: data.shopPhotoUrl,
      isOnline: data.isOnline,
      nextStep,
    });

    return {
      vendorId: profile.id,
      storeId: store.id,
      shopAddress: store.shopAddress,
      city: store.city,
      pinCode: store.pinCode,
      latitude: store.latitude,
      longitude: store.longitude,
      shopPhotoUrl: store.shopPhotoUrl,
      isOnline: store.isOnline,
      onboardingStep: nextStep,
    };
  }

  public async submitPan(userId: string, panNumber: string) {
    const profile = await this.repo.ensureProfile(userId);
    const normalizedPan = panNumber.trim().toUpperCase();
    const panHash = this.hmacDigest("pan", normalizedPan);

    const duplicate = await this.repo.findKycByPanHash(panHash);
    if (duplicate && duplicate.vendorId !== profile.id) {
      throw new ConflictError("This PAN number is already linked to another vendor account");
    }

    const nextStep = Math.max(profile.onboardingStep, 4);
    const kyc = await this.repo.upsertPanKyc({
      vendorId: profile.id,
      panNumberMasked: this.maskPan(normalizedPan),
      panHash,
      nextStep,
    });

    return {
      panVerified: kyc.panVerified,
      panNumberMasked: kyc.panNumberMasked,
      onboardingStep: nextStep,
    };
  }

  public async sendAadhaarOtp(
    userId: string,
    data: { aadhaarNumber: string; frontImageUrl: string; backImageUrl: string },
    ipAddress?: string
  ) {
    const profile = await this.repo.ensureProfile(userId);
    const phone = profile.contactPhone || profile.user.phone;
    if (!phone) {
      throw new BadRequestError("A verified vendor phone number is required for Aadhaar OTP");
    }

    const otpChallenge = await this.otpService.generateAndSendOtp(
      {
        phone,
        accountType: "VENDOR_APPLICANT",
        purpose: "PHONE_VERIFICATION",
        otpLength: 6,
      },
      { userId, ipAddress }
    );

    const aadhaarLast4 = data.aadhaarNumber.slice(-4);
    const aadhaarHash = this.hmacDigest("aadhaar", data.aadhaarNumber);

    await this.repo.upsertAadhaarChallenge({
      vendorId: profile.id,
      aadhaarLast4,
      aadhaarHash,
      frontImageUrl: data.frontImageUrl,
      backImageUrl: data.backImageUrl,
      challengeId: otpChallenge.challengeId,
    });

    return {
      challengeId: otpChallenge.challengeId,
      cooldownSeconds: otpChallenge.cooldownSeconds,
      aadhaarLast4,
    };
  }

  public async verifyAadhaarOtp(
    userId: string,
    data: { challengeId: string; aadhaarNumber: string; otp: string }
  ) {
    const profile = await this.repo.ensureProfile(userId);
    const phone = profile.contactPhone || profile.user.phone;
    if (!phone) {
      throw new BadRequestError("A verified vendor phone number is required for Aadhaar OTP");
    }

    if (
      !profile.kyc?.aadhaarChallengeId ||
      profile.kyc.aadhaarChallengeId !== data.challengeId
    ) {
      throw new BadRequestError("Aadhaar OTP challenge does not match pending verification");
    }

    const incomingHash = this.hmacDigest("aadhaar", data.aadhaarNumber);
    if (profile.kyc.aadhaarHash !== incomingHash) {
      throw new BadRequestError("Aadhaar number does not match the initiated challenge");
    }

    await this.otpService.verifyOtp(
      {
        challengeId: data.challengeId,
        otp: data.otp,
        phone,
        accountType: "VENDOR_APPLICANT",
        purpose: "PHONE_VERIFICATION",
      },
      { userId }
    );

    const nextStep = Math.max(profile.onboardingStep, 4);
    const updated = await this.repo.markAadhaarVerified(profile.id, nextStep);

    return {
      aadhaarVerified: updated.aadhaarVerified,
      aadhaarLast4: updated.aadhaarLast4,
      onboardingStep: nextStep,
    };
  }

  public async saveDocument(
    userId: string,
    data: {
      documentType: VendorDocumentType;
      ownershipType?: ShopOwnershipType;
      fileUrl: string;
      fileKey?: string;
      fileName?: string;
    }
  ) {
    const profile = await this.repo.ensureProfile(userId);
    const nextStep = Math.max(profile.onboardingStep, 5);

    const doc = await this.repo.upsertDocument({
      vendorId: profile.id,
      documentType: data.documentType,
      ownershipType: data.ownershipType,
      fileUrl: data.fileUrl,
      fileKey: data.fileKey,
      fileName: data.fileName,
      nextStep,
    });

    return {
      document: {
        id: doc.id,
        documentType: doc.documentType,
        ownershipType: doc.ownershipType,
        fileUrl: doc.fileUrl,
        fileName: doc.fileName,
        status: doc.status,
      },
      onboardingStep: nextStep,
    };
  }

  public async saveBankDetails(
    userId: string,
    data: {
      bankName: string;
      accountHolderName: string;
      accountNumber: string;
      ifscCode: string;
    }
  ) {
    const profile = await this.repo.ensureProfile(userId);
    const nextStep = Math.max(profile.onboardingStep, 5);

    const account = await this.repo.upsertDefaultBankAccount({
      vendorId: profile.id,
      bankName: data.bankName,
      accountHolderName: data.accountHolderName,
      accountNumberLast4: data.accountNumber.slice(-4),
      accountNumberEncrypted: this.encryptSecret(data.accountNumber),
      ifscCode: data.ifscCode.toUpperCase(),
      nextStep,
    });

    return {
      bankAccount: {
        id: account.id,
        bankName: account.bankName,
        accountHolderName: account.accountHolderName,
        maskedAccountNumber: `XXXX${account.accountNumberLast4}`,
        ifscCode: account.ifscCode,
        isVerified: account.isVerified,
        isDefault: account.isDefault,
      },
      onboardingStep: nextStep,
    };
  }

  public async getSummary(userId: string) {
    const profile = await this.repo.ensureProfile(userId);
    const defaultBank = profile.bankAccounts[0] ?? null;

    return {
      vendorId: profile.id,
      vendorCode: profile.vendorCode,
      onboardingStatus: profile.onboardingStatus,
      businessInfo: {
        storeName: profile.store?.storeName ?? "",
        ownerFullName: profile.ownerFullName,
        contactPhone: profile.contactPhone,
        categoryIds: profile.store?.categoryIds ?? [],
        subCategoryIds: profile.store?.subCategoryIds ?? [],
      },
      storeDetails: profile.store
        ? {
            shopAddress: profile.store.shopAddress,
            city: profile.store.city,
            pinCode: profile.store.pinCode,
            latitude: profile.store.latitude,
            longitude: profile.store.longitude,
            shopPhotoUrl: profile.store.shopPhotoUrl,
            isOnline: profile.store.isOnline,
          }
        : null,
      kyc: {
        panVerified: profile.kyc?.panVerified ?? false,
        panNumberMasked: profile.kyc?.panNumberMasked ?? null,
        aadhaarVerified: profile.kyc?.aadhaarVerified ?? false,
        aadhaarMasked: profile.kyc?.aadhaarLast4
          ? `XXXX-XXXX-${profile.kyc.aadhaarLast4}`
          : null,
      },
      documents: profile.documents.map((d) => ({
        id: d.id,
        documentType: d.documentType,
        ownershipType: d.ownershipType,
        fileUrl: d.fileUrl,
        fileName: d.fileName,
        status: d.status,
        rejectionReason: d.rejectionReason,
      })),
      bankAccount: defaultBank
        ? {
            id: defaultBank.id,
            bankName: defaultBank.bankName,
            accountHolderName: defaultBank.accountHolderName,
            maskedAccountNumber: `XXXX${defaultBank.accountNumberLast4}`,
            ifscCode: defaultBank.ifscCode,
            isVerified: defaultBank.isVerified,
          }
        : null,
    };
  }

  public async submitForVerification(userId: string) {
    const profile = await this.repo.ensureProfile(userId);
    if (profile.onboardingStatus === "APPROVED") {
      throw new ConflictError("Vendor onboarding application is already approved");
    }
    const missing: FieldError[] = [];

    if (!profile.store?.storeName || profile.store.categoryIds.length === 0) {
      missing.push({ field: "businessInfo", message: "Business information is incomplete" });
    }
    if (!profile.store?.shopAddress || !profile.store.city || !profile.store.pinCode) {
      missing.push({ field: "storeDetails", message: "Store address details are incomplete" });
    }
    if (!profile.kyc?.panVerified) {
      missing.push({ field: "pan", message: "PAN verification is required" });
    }
    if (!profile.kyc?.aadhaarVerified) {
      missing.push({ field: "aadhaar", message: "Aadhaar verification is required" });
    }
    if (profile.documents.length === 0) {
      missing.push({ field: "documents", message: "At least one business document is required" });
    }
    if (profile.bankAccounts.length === 0) {
      missing.push({ field: "bankAccount", message: "Bank account details are required" });
    }

    if (missing.length > 0) {
      throw new ValidationError("Cannot submit incomplete vendor onboarding application", missing);
    }

    const updated = await this.repo.markSubmittedForVerification(profile.id);
    return {
      vendorId: updated.id,
      onboardingStatus: updated.onboardingStatus,
      agreedToTerms: updated.agreedToTerms,
      submittedAt: updated.agreedAt?.toISOString() ?? null,
    };
  }

  public async getVerificationFixes(userId: string) {
    const profile = await this.repo.ensureProfile(userId);
    const rejectedDocs = profile.documents
      .filter((d) => d.status === "REJECTED")
      .map((d) => ({
        documentType: d.documentType,
        reason: d.rejectionReason ?? "Document needs re-upload",
      }));

    return {
      onboardingStatus: profile.onboardingStatus,
      rejectionReasons: profile.rejectionReasons ?? [],
      rejectedDocuments: rejectedDocs,
    };
  }
}
