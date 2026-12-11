import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { ContactService, type CreateContactPayload } from "../services/contact.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createContactController(prisma: PrismaClient) {
  const contactService = new ContactService({ prisma });

  const createContact = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as { body: CreateContactPayload };
    const result = await contactService.createMessage(body);

    res.status(201).json({
      success: true,
      data: result,
    });
  });

  return {
    createContact,
  };
}
