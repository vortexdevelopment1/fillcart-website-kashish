import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { WebsiteBlogPost } from "../../../database/generated/client/client.js";
import { BlogRepository, type BlogSummary } from "../repositories/blog.repository.js";
import { ApiError } from "../utils/ApiError.js";

export interface GetBlogsParams {
  category?: string;
  page?: number;
  limit?: number;
}

export interface GetBlogsResult {
  posts: BlogSummary[];
  categories: string[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class BlogService {
  private readonly blogRepo: BlogRepository;

  constructor(prisma: PrismaClient) {
    this.blogRepo = new BlogRepository(prisma);
  }

  async getBlogs({ category, page = 1, limit = 10 }: GetBlogsParams = {}): Promise<GetBlogsResult> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const [posts, total, categories] = await Promise.all([
      this.blogRepo.findPublishedBlogs({ category, skip, take: safeLimit }),
      this.blogRepo.countPublishedBlogs({ category }),
      this.blogRepo.findDistinctCategories(),
    ]);

    const totalPages = Math.ceil(total / safeLimit);

    return {
      posts,
      categories,
      pagination: {
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
      },
    };
  }

  async getBlogBySlug(slug: string): Promise<WebsiteBlogPost> {
    const post = await this.blogRepo.findPublishedBlogBySlug(slug);

    if (!post) {
      throw new ApiError(404, "Blog post not found", "BLOG_NOT_FOUND");
    }

    return post;
  }
}
