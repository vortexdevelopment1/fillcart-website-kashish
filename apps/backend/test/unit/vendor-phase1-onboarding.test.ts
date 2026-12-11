import { describe, it, expect, beforeEach, vi } from "vitest";
import { InMemoryStorageService } from "../../src/infrastructure/storage/index.js";
import { OtpService } from "../../src/modules/auth/services/otp.service.js";
import { IdentityService } from "../../src/modules/auth/services/identity.service.js";
import { VendorOnboardingService } from "../../src/modules/vendors/services/vendor-onboarding.service.js";

describe("Phase 1 — Central Auth Phone-OTP Login & Vendor Onboarding/KYC", () => {
  it("generates 4-digit OTP when otpLength=4 and loginWithPhoneOtp provisions new VENDOR_APPLICANT session", async () => {
    const otpStore = new Map<string, any>();
    const createdUsers: any[] = [];

    const mockPrisma: any = {
      $transaction: vi.fn(async (cb) => {
        return await cb({
          $executeRaw: vi.fn().mockResolvedValue(1),
          rateLimitRecord: {
            count: vi.fn().mockResolvedValue(0),
            createMany: vi.fn().mockResolvedValue({ count: 2 }),
          },
          user: {
            create: vi.fn(async ({ data }) => {
              createdUsers.push(data);
              return data;
            }),
          },
          vendorProfile: {
            create: vi.fn(async ({ data }) => data),
          },
        });
      }),
      otpChallenge: {
        create: vi.fn(async ({ data }) => {
          const record = {
            ...data,
            consumedAt: data.consumedAt ?? null,
            userId: data.userId ?? null,
            sessionId: data.sessionId ?? null,
          };
          otpStore.set(data.id, record);
          return record;
        }),
        findUnique: vi.fn(async ({ where }) => otpStore.get(where.id) ?? null),
        update: vi.fn(async ({ where, data }) => {
          const cur = otpStore.get(where.id);
          if (cur) otpStore.set(where.id, { ...cur, ...data });
          return cur;
        }),
      },
      user: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    };

    const otpService = new OtpService(mockPrisma, "test-secret-16-chars");
    const mockSessionService: any = {
      createSession: vi.fn().mockResolvedValue({
        accessToken: "jwt-vendor-onboarding",
        refreshToken: "rt-123",
        expiresIn: 900,
      }),
    };
    const identityService = new IdentityService(mockPrisma, mockSessionService);

    let capturedOtp = "";
    vi.spyOn(otpService, "deliverOtpViaMsg91").mockImplementation(async (_phone, otp) => {
      capturedOtp = otp;
    });

    const sendRes = await otpService.generateAndSendOtp({
      phone: "+919876543210",
      accountType: "VENDOR_APPLICANT",
      purpose: "LOGIN",
      otpLength: 4,
    });

    expect(capturedOtp).toMatch(/^\d{4}$/);

    const loginRes = await identityService.loginWithPhoneOtp(
      {
        challengeId: sendRes.challengeId,
        otp: capturedOtp,
        phone: "+919876543210",
        accountType: "VENDOR_APPLICANT",
      },
      otpService
    );

    expect(loginRes.isNewUser).toBe(true);
    expect(loginRes.onboardingStatus).toBe("NOT_STARTED");
    expect(loginRes.tokens.accessToken).toBe("jwt-vendor-onboarding");
    expect(createdUsers[0].accountType).toBe("VENDOR_APPLICANT");
    expect(createdUsers[0].status).toBe("PENDING_APPROVAL");
  });

  describe("VendorOnboardingService", () => {
    let service: VendorOnboardingService;
    let mockRepo: any;
    let storage: InMemoryStorageService;
    let mockOtpService: any;

    const baseProfile = {
      id: "vendor-1",
      userId: "user-1",
      vendorCode: "VND-ABC123",
      ownerFullName: "Ramesh Kumar",
      contactPhone: "+919876543210",
      onboardingStatus: "IN_PROGRESS",
      onboardingStep: 1,
      agreedToTerms: false,
      rejectionReasons: null,
      user: { id: "user-1", fullName: "Ramesh Kumar", phone: "+919876543210", status: "PENDING_APPROVAL" },
      store: {
        id: "store-1",
        storeName: "Fresh Mart",
        shopAddress: "12 MG Road",
        city: "Indore",
        pinCode: "452001",
        latitude: 22.7196,
        longitude: 75.8577,
        shopPhotoUrl: "https://storage.fillcart.local/shop.jpg",
        isOnline: true,
        categoryIds: ["cat-1"],
        subCategoryIds: ["sub-1"],
      },
      kyc: {
        panVerified: true,
        panNumberMasked: "XXXXX1234F",
        aadhaarVerified: true,
        aadhaarLast4: "9012",
        aadhaarHash: null,
        aadhaarChallengeId: null,
      },
      documents: [
        {
          id: "doc-1",
          documentType: "FSSAI",
          ownershipType: null,
          fileUrl: "https://storage.fillcart.local/fssai.pdf",
          fileName: "fssai.pdf",
          status: "PENDING",
          rejectionReason: null,
        },
      ],
      bankAccounts: [
        {
          id: "bank-1",
          bankName: "HDFC Bank",
          accountHolderName: "Ramesh Kumar",
          accountNumberLast4: "9012",
          ifscCode: "HDFC0001234",
          isVerified: true,
          isDefault: true,
        },
      ],
    };

    beforeEach(() => {
      storage = new InMemoryStorageService();
      mockOtpService = {
        generateAndSendOtp: vi.fn().mockResolvedValue({ challengeId: "ch-aadhaar", cooldownSeconds: 60 }),
        verifyOtp: vi.fn().mockResolvedValue(true),
      };
      mockRepo = {
        ensureProfile: vi.fn().mockResolvedValue(baseProfile),
        findActiveCategories: vi.fn().mockResolvedValue([]),
        findValidCategoryIds: vi.fn().mockResolvedValue(new Set(["cat-1"])),
        findValidSubCategoryIds: vi.fn().mockResolvedValue(new Set(["sub-1"])),
        upsertBusinessInfo: vi.fn().mockResolvedValue({
          id: "store-1",
          storeName: "Fresh Mart",
          categoryIds: ["cat-1"],
          subCategoryIds: ["sub-1"],
        }),
        findKycByPanHash: vi.fn().mockResolvedValue(null),
        upsertPanKyc: vi.fn(async ({ panNumberMasked }) => ({ panVerified: true, panNumberMasked })),
        upsertDefaultBankAccount: vi.fn(async (p) => ({ id: "bank-1", ...p, isVerified: true, isDefault: true })),
        markSubmittedForVerification: vi.fn().mockResolvedValue({
          id: "vendor-1",
          onboardingStatus: "PENDING_REVIEW",
          agreedToTerms: true,
          agreedAt: new Date(),
        }),
      };
      service = new VendorOnboardingService(
        mockRepo,
        storage,
        mockOtpService,
        "test-kyc-secret-min-16-chars!"
      );
    });

    it("rejects duplicate PAN linked to a different vendor with 409 ConflictError", async () => {
      mockRepo.findKycByPanHash.mockResolvedValueOnce({ vendorId: "other-vendor" });

      await expect(service.submitPan("user-1", "ABCDE1234F")).rejects.toMatchObject({
        statusCode: 409,
        code: "CONFLICT",
      });
    });

    it("masks PAN, Aadhaar, and bank account numbers in getSummary", async () => {
      const panRes = await service.submitPan("user-1", "abcde1234f");
      expect(panRes.panNumberMasked).toBe("XXXXX1234F");

      const bankRes = await service.saveBankDetails("user-1", {
        bankName: "HDFC Bank",
        accountHolderName: "Ramesh Kumar",
        accountNumber: "123456789012",
        ifscCode: "hdfc0001234",
      });
      expect(bankRes.bankAccount.maskedAccountNumber).toBe("XXXX9012");
      expect(mockRepo.upsertDefaultBankAccount.mock.calls[0][0].accountNumberEncrypted).not.toContain(
        "123456789012"
      );

      const summary = await service.getSummary("user-1");
      expect(summary.kyc.aadhaarMasked).toBe("XXXX-XXXX-9012");
      expect(summary.bankAccount?.maskedAccountNumber).toBe("XXXX9012");
    });

    it("blocks onboarding submit with 400 ValidationError when sections are missing, succeeds when complete", async () => {
      mockRepo.ensureProfile.mockResolvedValueOnce({
        ...baseProfile,
        documents: [],
        bankAccounts: [],
      });

      await expect(service.submitForVerification("user-1")).rejects.toMatchObject({
        statusCode: 400,
        code: "VALIDATION_ERROR",
      });

      const res = await service.submitForVerification("user-1");
      expect(res.onboardingStatus).toBe("PENDING_REVIEW");
    });

    it("rejects empty base64 upload and stores valid uploads via IStorageService", async () => {
      await expect(
        service.uploadAsset("user-1", {
          folder: "store-photos",
          fileName: "empty.jpg",
          mimeType: "image/jpeg",
          base64Data: "data:image/jpeg;base64,",
        })
      ).rejects.toMatchObject({ statusCode: 400 });

      const uploaded = await service.uploadAsset("user-1", {
        folder: "store-photos",
        fileName: "shop.jpg",
        mimeType: "image/jpeg",
        base64Data: Buffer.from("fake-image-bytes").toString("base64"),
      });
      expect(uploaded.provider).toBe("memory");
      expect(uploaded.bytes).toBeGreaterThan(0);
    });

    it("rejects invalid category IDs during onboarding business-info update", async () => {
      mockRepo.findValidCategoryIds.mockResolvedValueOnce(new Set(["cat-1"]));

      await expect(
        service.updateBusinessInfo("user-1", {
          storeName: "Fresh Mart",
          ownerFullName: "Ramesh Kumar",
          categoryIds: ["cat-1", "cat-invalid"],
          subCategoryIds: ["sub-1"],
        })
      ).rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
    });
  });
});
