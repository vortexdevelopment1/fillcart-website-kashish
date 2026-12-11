import crypto from "node:crypto";
import type { PrismaClient } from "../../src/database/generated/client/client.js";

const BASELINE_CATEGORIES: Array<{
  slug: string;
  name: string;
  iconKey: string;
  sortOrder: number;
  subCategories: Array<{ slug: string; name: string }>;
}> = [
  {
    slug: "grocery",
    name: "Grocery",
    iconKey: "grocery",
    sortOrder: 1,
    subCategories: [
      { slug: "dairy-bread-eggs", name: "Dairy, Bread & Eggs" },
      { slug: "atta-rice-oil-dals", name: "Atta, Rice, Oil & Dals" },
      { slug: "tea-coffee-more", name: "Tea, Coffee & More" },
      { slug: "ice-creams-more", name: "Ice Creams & More" },
      { slug: "masala-dry-fruits-more", name: "Masala, Dry Fruits & More" },
      { slug: "frozen-food", name: "Frozen Food" },
      { slug: "sweet-cravings", name: "Sweet Cravings" },
      { slug: "breakfast-sauces", name: "Breakfast & Sauces" },
      { slug: "cold-drinks-juices", name: "Cold Drinks & Juices" },
      { slug: "munchies", name: "Munchies" },
      { slug: "meats-fish-chicken-eggs", name: "Meats, Fish, Chicken & Eggs" },
      { slug: "biscuits", name: "Biscuits" },
      { slug: "packaged-food", name: "Packaged Food" },
    ],
  },
  {
    slug: "vegetables",
    name: "Vegetables",
    iconKey: "vegetables",
    sortOrder: 2,
    subCategories: [
      { slug: "fruits-vegetables", name: "Fruits & Vegetables" },
    ],
  },
  {
    slug: "beauty",
    name: "Beauty",
    iconKey: "beauty",
    sortOrder: 3,
    subCategories: [
      { slug: "skincare-personal-care", name: "Skincare & Personal Care" },
      { slug: "jewellery", name: "Jewellery" },
    ],
  },
  {
    slug: "stationery",
    name: "Stationery",
    iconKey: "stationery",
    sortOrder: 4,
    subCategories: [
      { slug: "notebooks-office", name: "Notebooks & Office" },
    ],
  },
  {
    slug: "electronics",
    name: "Electronics",
    iconKey: "electronics",
    sortOrder: 5,
    subCategories: [
      { slug: "accessories-cables", name: "Accessories & Cables" },
    ],
  },
];

export async function seedVendorCategories(prisma: PrismaClient): Promise<void> {
  for (const cat of BASELINE_CATEGORIES) {
    const category = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        iconKey: cat.iconKey,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: {
        id: crypto.randomUUID(),
        slug: cat.slug,
        name: cat.name,
        iconKey: cat.iconKey,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      select: { id: true },
    });

    for (const sub of cat.subCategories) {
      await prisma.subCategory.upsert({
        where: {
          categoryId_slug: {
            categoryId: category.id,
            slug: sub.slug,
          },
        },
        update: {
          name: sub.name,
          isActive: true,
        },
        create: {
          id: crypto.randomUUID(),
          categoryId: category.id,
          slug: sub.slug,
          name: sub.name,
          isActive: true,
        },
      });
    }
  }
}
