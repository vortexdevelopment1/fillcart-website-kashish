import type { PrismaClient,  WebsiteBlogPost, Prisma  } from "../../../database/generated/client/client.js";

const BLOG_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  coverImageUrl: true,
  category: true,
  authorName: true,
  authorRole: true,
  readTimeMinutes: true,
  tags: true,
  isFeatured: true,
  publishedAt: true,
  createdAt: true,
} satisfies Prisma.WebsiteBlogPostSelect;

export type BlogSummary = Prisma.WebsiteBlogPostGetPayload<{ select: typeof BLOG_LIST_SELECT }>;

export class BlogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findPublishedBlogs({
    category,
    skip = 0,
    take = 10,
  }: { category?: string; skip?: number; take?: number } = {}): Promise<BlogSummary[]> {
    const where: Prisma.WebsiteBlogPostWhereInput = {
      isPublished: true,
      ...(category && category !== "All" ? { category } : {}),
    };

    return this.prisma.websiteBlogPost.findMany({
      where,
      select: BLOG_LIST_SELECT,
      orderBy: { publishedAt: "desc" },
      skip,
      take,
    });
  }

  async countPublishedBlogs({ category }: { category?: string } = {}): Promise<number> {
    const where: Prisma.WebsiteBlogPostWhereInput = {
      isPublished: true,
      ...(category && category !== "All" ? { category } : {}),
    };

    return this.prisma.websiteBlogPost.count({ where });
  }

  async findDistinctCategories(): Promise<string[]> {
    const records = await this.prisma.websiteBlogPost.findMany({
      where: { isPublished: true },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });
    return records.map((r) => r.category).filter((c): c is string => Boolean(c));
  }

  async findPublishedBlogBySlug(slug: string): Promise<WebsiteBlogPost | null> {
    const post = await this.prisma.websiteBlogPost.findUnique({
      where: { slug },
    });

    if (!post || !post.isPublished) {
      return null;
    }

    return post;
  }
}
