import { describe, it, expect, beforeEach, vi } from "vitest";
import { VendorProfileService } from "../../src/modules/vendors/services/vendor-profile.service.js";

describe("Phase 8 — Vendor Profile, Store Details, Bank Accounts, Notifications & Support FAQs", () => {
  let service: VendorProfileService;
  let mockRepo: any;

  beforeEach(() => {
    mockRepo = {
      findProfileByUserId: vi.fn(),
      updateProfileAndStore: vi.fn(),
      findStoreBusinessDetails: vi.fn(),
      findValidCategoryIds: vi.fn(),
      findValidSubCategoryIds: vi.fn(),
      updateStoreBusinessDetails: vi.fn(),
      listBankAccounts: vi.fn(),
      upsertDefaultBankAccount: vi.fn(),
      listNotifications: vi.fn(),
      markAllNotificationsRead: vi.fn(),
      getNotificationPreferences: vi.fn(),
      upsertNotificationPreferences: vi.fn(),
    };
    service = new VendorProfileService(mockRepo, "test-kyc-secret-key-min-32-chars!!");
  });

  it("returns profile summary and masks bank account numbers without exposing encrypted ciphertext", async () => {
    mockRepo.findProfileByUserId.mockResolvedValueOnce({
      id: "vendor-1",
      vendorCode: "VND-1001",
      ownerFullName: "Ramesh Kumar",
      contactPhone: "+919876543210",
      alternatePhone: null,
      businessEmail: "ramesh@freshmart.in",
      avatarUrl: null,
      onboardingStatus: "APPROVED",
      user: {
        id: "user-1",
        fullName: "Ramesh Kumar",
        phone: "+919876543210",
        displayEmail: "ramesh@freshmart.in",
        status: "ACTIVE",
      },
      store: {
        id: "store-1",
        storeName: "Fresh Mart",
        city: "Pune",
        isOnline: true,
        rating: 4.7,
        shopPhotoUrl: "https://cdn.example/shop.jpg",
      },
      kyc: {
        panNumberMasked: "XXXXX1234F",
        panVerified: true,
        aadhaarLast4: "9876",
        aadhaarVerified: true,
      },
      bankAccounts: [
        {
          id: "bank-1",
          bankName: "HDFC Bank",
          accountHolderName: "Ramesh Kumar",
          accountNumberLast4: "4321",
          ifscCode: "HDFC0001234",
          isVerified: true,
          isDefault: true,
          createdAt: new Date("2026-12-01T00:00:00Z"),
        },
      ],
    });

    const res = await service.getProfile("user-1");
    expect(res.profile.ownerName).toBe("Ramesh Kumar");
    expect(res.profile.kycVerified).toBe(true);
    expect(res.profile.defaultBankAccount?.maskedAccountNumber).toBe("XXXX XXXX 4321");
    expect((res.profile.defaultBankAccount as any).accountNumberEncrypted).toBeUndefined();
  });

  it("encrypts default bank account with AES-256-GCM and exposes only last 4 digits", async () => {
    mockRepo.findProfileByUserId.mockResolvedValueOnce({
      id: "vendor-1",
      bankAccounts: [],
      user: { id: "user-1", phone: "+919876543210" },
    });
    mockRepo.upsertDefaultBankAccount.mockImplementationOnce(async (params: any) => ({
      id: "bank-2",
      bankName: params.bankName,
      accountHolderName: params.accountHolderName,
      accountNumberLast4: params.accountNumberLast4,
      ifscCode: params.ifscCode,
      isVerified: true,
      isDefault: true,
      createdAt: new Date("2026-12-01T00:00:00Z"),
    }));

    const res = await service.upsertDefaultBankAccount("user-1", {
      bankName: "ICICI Bank",
      accountHolderName: "Ramesh Kumar",
      accountNumber: "123456789012",
      ifscCode: "icic0001234",
    });

    const repoCall = mockRepo.upsertDefaultBankAccount.mock.calls[0]?.[0];
    expect(repoCall.accountNumberLast4).toBe("9012");
    expect(repoCall.accountNumberEncrypted).not.toContain("123456789012");
    expect(repoCall.accountNumberEncrypted.split(":")).toHaveLength(3);
    expect(repoCall.ifscCode).toBe("ICIC0001234");
    expect(res.bankAccount.maskedAccountNumber).toBe("XXXX XXXX 9012");
  });

  it("validates category and subcategory ownership when updating store business details", async () => {
    mockRepo.findValidCategoryIds.mockResolvedValueOnce(new Set(["cat-1"]));

    await expect(
      service.updateStoreBusinessDetails("store-1", "vendor-1", {
        shopName: "Fresh Mart",
        categoryIds: ["cat-1", "cat-invalid"],
        subCategoryIds: ["sub-1"],
      })
    ).rejects.toThrow("One or more selected categories are invalid");
  });

  it("lists notifications with unread count, marks all read, updates preferences, and returns FAQs", async () => {
    mockRepo.findProfileByUserId.mockResolvedValue({
      id: "vendor-1",
      user: { id: "user-1" },
      bankAccounts: [],
    });

    mockRepo.listNotifications.mockResolvedValueOnce({
      items: [
        {
          id: "notif-1",
          title: "New Order #FC1001",
          subtitle: "2 items ready to pack",
          category: "ORDERS",
          isRead: false,
          createdAt: new Date("2026-12-01T10:00:00Z"),
        },
      ],
      total: 1,
      unreadCount: 1,
    });

    const listRes = await service.getNotifications("user-1", 1, 20);
    expect(listRes.unreadCount).toBe(1);
    expect(listRes.items[0]?.title).toBe("New Order #FC1001");

    mockRepo.markAllNotificationsRead.mockResolvedValueOnce({ updatedCount: 1 });
    expect(await service.markAllNotificationsRead("user-1")).toEqual({ updatedCount: 1 });

    mockRepo.getNotificationPreferences.mockResolvedValueOnce(null);
    const defaultPrefs = await service.getNotificationPreferences("user-1");
    expect(defaultPrefs.preferences.enableNotification).toBe(true);

    const faqs = service.getSupportFaqs();
    expect(faqs.faqs.length).toBeGreaterThanOrEqual(4);
  });
});
