import { Router, type RequestHandler } from "express";
import { validateRequest } from "../../../middleware/validate-request.js";
import {
  vendorUploadRequestSchema,
  businessInfoRequestSchema,
  storeDetailsRequestSchema,
  panKycRequestSchema,
  aadhaarSendOtpRequestSchema,
  aadhaarVerifyOtpRequestSchema,
  businessDocumentsRequestSchema,
  bankDetailsRequestSchema,
  onboardingSubmitRequestSchema,
} from "@fillcart/validations";
import { VendorOnboardingController } from "../controllers/vendor-onboarding.controller.js";

export function createVendorOnboardingRouter(
  controller: VendorOnboardingController,
  authenticateVendor: RequestHandler
): Router {
  const router = Router();

  router.get("/categories", authenticateVendor, controller.getCategories);
  router.post(
    "/uploads",
    authenticateVendor,
    validateRequest({ body: vendorUploadRequestSchema }),
    controller.uploadAsset
  );

  router.get("/onboarding/status", authenticateVendor, controller.getOnboardingStatus);
  router.put(
    "/onboarding/business-info",
    authenticateVendor,
    validateRequest({ body: businessInfoRequestSchema }),
    controller.updateBusinessInfo
  );
  router.put(
    "/onboarding/store-details",
    authenticateVendor,
    validateRequest({ body: storeDetailsRequestSchema }),
    controller.updateStoreDetails
  );

  router.post(
    "/kyc/pan",
    authenticateVendor,
    validateRequest({ body: panKycRequestSchema }),
    controller.submitPan
  );
  router.post(
    "/kyc/aadhaar/otp/send",
    authenticateVendor,
    validateRequest({ body: aadhaarSendOtpRequestSchema }),
    controller.sendAadhaarOtp
  );
  router.post(
    "/kyc/aadhaar/otp/verify",
    authenticateVendor,
    validateRequest({ body: aadhaarVerifyOtpRequestSchema }),
    controller.verifyAadhaarOtp
  );

  router.put(
    "/onboarding/documents",
    authenticateVendor,
    validateRequest({ body: businessDocumentsRequestSchema }),
    controller.saveDocument
  );
  router.put(
    "/onboarding/bank-details",
    authenticateVendor,
    validateRequest({ body: bankDetailsRequestSchema }),
    controller.saveBankDetails
  );

  router.get("/onboarding/summary", authenticateVendor, controller.getSummary);
  router.post(
    "/onboarding/submit",
    authenticateVendor,
    validateRequest({ body: onboardingSubmitRequestSchema }),
    controller.submitForVerification
  );
  router.get(
    "/onboarding/verification-fixes",
    authenticateVendor,
    controller.getVerificationFixes
  );

  return router;
}
