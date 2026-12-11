import type { PrismaClient } from "../../src/database/generated/client/client.js";

export async function seedCustomerCatalog(prisma: PrismaClient): Promise<void> {
  // Ensure a default store exists
  let store = await prisma.store.findFirst({ where: { storeName: "Fillcart FreshMart" } });
  if (!store) {
    // Ensure a vendor user & profile exist for the store
    const vendorUser = await prisma.user.upsert({
      where: { emailNormalized: "store@fillcart.in" },
      create: {
        emailNormalized: "store@fillcart.in",
        displayEmail: "store@fillcart.in",
        fullName: "Fillcart FreshMart",
        accountType: "VENDOR_APPLICANT",
        status: "ACTIVE",
      },
      update: {},
    });

    const vendorProfile = await prisma.vendorProfile.upsert({
      where: { userId: vendorUser.id },
      create: {
        userId: vendorUser.id,
        vendorCode: "VND-FRESHMART-001",
        ownerFullName: "Fillcart FreshMart",
        contactPhone: "+919876543210",
        onboardingStatus: "APPROVED",
      },
      update: {},
    });

    store = await prisma.store.create({
      data: {
        vendorId: vendorProfile.id,
        storeName: "Fillcart FreshMart",
        shopAddress: "MG Road, Bengaluru",
        city: "Bengaluru",
        isOnline: true,
      },
    });
  }

  const category = await prisma.category.findFirst({ where: { isActive: true } });
  if (!category) return;

  const sampleProducts = [
    { name: "Amul Taaza Toned Milk 1L", brand: "Amul", price: 54, sku: "FC-MILK-1L" },
    { name: "Farm Fresh Brown Eggs (6 pcs)", brand: "FreshFarm", price: 65, sku: "FC-EGG-6" },
    { name: "Aashirvaad Shudh Chakki Atta 5kg", brand: "Aashirvaad", price: 245, sku: "FC-ATTA-5KG" },
    { name: "Tata Salt Lite 1kg", brand: "Tata", price: 32, sku: "FC-SALT-1KG" },
    { name: "Fortune Sunlite Refined Oil 1L", brand: "Fortune", price: 145, sku: "FC-OIL-1L" },
    { name: "Organic Bananas (6 pcs)", brand: "Fillcart Fresh", price: 42, sku: "FC-BANANA-6" },
  ];

  for (const item of sampleProducts) {
    const existing = await prisma.product.findFirst({
      where: { storeId: store.id, name: item.name },
    });
    if (!existing) {
      await prisma.product.create({
        data: {
          storeId: store.id,
          category: category.name,
          subCategory: "General",
          sku: item.sku,
          name: item.name,
          brand: item.brand,
          unitPackSize: "1 unit",
          mrp: item.price + 10,
          sellingPrice: item.price,
        },
      });
    }
  }
}
