import type { PrismaClient } from "../../../database/generated/client/client.js";
import { Router } from "express";
import { createBlogController } from "../controllers/blog.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  getBlogsQuerySchema,
  getBlogBySlugParamsSchema,
} from "@fillcart/validations";

export function createBlogsRouter(deps: { prisma: PrismaClient }): Router {
  const { prisma } = deps;
  const blogsRouter = Router();
  const { getBlogs, getBlogBySlug } = createBlogController(prisma);

  // Public blogs endpoints
  blogsRouter.get("/", validate(getBlogsQuerySchema), getBlogs);
  blogsRouter.get("/:slug", validate(getBlogBySlugParamsSchema), getBlogBySlug);

  return blogsRouter;
}
