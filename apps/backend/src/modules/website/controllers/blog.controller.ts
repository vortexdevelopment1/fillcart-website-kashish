import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { BlogService } from "../services/blog.service.js";
import type { GetBlogBySlugParamsInput, GetBlogsQueryInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createBlogController(prisma: PrismaClient) {
  const blogService = new BlogService(prisma);

  const getBlogs = asyncHandler(async (req: Request, res: Response) => {
    const validated = req.validated as GetBlogsQueryInput | undefined;
    const { category, page = 1, limit = 10 } = validated?.query || {};
    const result = await blogService.getBlogs({ category, page, limit });

    res.json({
      success: true,
      data: result.posts,
      categories: result.categories,
      pagination: result.pagination,
    });
  });

  const getBlogBySlug = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as GetBlogBySlugParamsInput;
    const post = await blogService.getBlogBySlug(params.slug);

    res.json({
      success: true,
      data: post,
    });
  });

  return {
    getBlogs,
    getBlogBySlug,
  };
}
