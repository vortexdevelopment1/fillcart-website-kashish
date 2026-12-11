import type { PrismaClient } from "../../../database/generated/client/client.js";
import type { Request, Response } from "express";
import { AddressService, type AddressCreatePayload, type AddressUpdatePayload } from "../services/address.service.js";
import type { AddressIdParamInput } from "@fillcart/validations";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createAddressController(prisma: PrismaClient) {
  const addressService = new AddressService(prisma);

  const getAddresses = asyncHandler(async (req: Request, res: Response) => {
    const data = await addressService.getAddresses(req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const createAddress = asyncHandler(async (req: Request, res: Response) => {
    const { body } = req.validated as { body: AddressCreatePayload };
    const data = await addressService.createAddress(req.customerAuth!.userId, body);
    res.status(201).json({ success: true, data });
  });

  const updateAddress = asyncHandler(async (req: Request, res: Response) => {
    const { params, body } = req.validated as AddressIdParamInput & { body: AddressUpdatePayload };
    const data = await addressService.updateAddress(params.id, req.customerAuth!.userId, body);
    res.status(200).json({ success: true, data });
  });

  const deleteAddress = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as AddressIdParamInput;
    const data = await addressService.deleteAddress(params.id, req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  const setDefaultAddress = asyncHandler(async (req: Request, res: Response) => {
    const { params } = req.validated as AddressIdParamInput;
    const data = await addressService.setDefault(params.id, req.customerAuth!.userId);
    res.status(200).json({ success: true, data });
  });

  return {
    getAddresses,
    createAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  };
}
