import type { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { CustomerOrdersService } from "../services/customer-orders.service.js";

function requireUserId(req: Request): string {
  const userId = req.customerAuth?.userId;
  if (!userId) {
    throw new UnauthorizedError("Customer authentication required", ERROR_CODES.UNAUTHORIZED);
  }
  return userId;
}

export class CustomerOrdersController {
  constructor(private readonly service: CustomerOrdersService) {}

  placeOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.placeOrder(requireUserId(req), req.body ?? {});
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listOrders(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getOrder(requireUserId(req), String(req.params.orderId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getTracking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getOrderTracking(requireUserId(req), String(req.params.orderId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  cancelOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.cancelOrder(requireUserId(req), String(req.params.orderId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  reorder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.reorder(requireUserId(req), String(req.params.orderId));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  requestRefund = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.requestRefund(
        requireUserId(req),
        String(req.params.orderId),
        req.body?.reason
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  submitReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.submitReview(
        requireUserId(req),
        String(req.params.orderId),
        req.body?.rating,
        req.body?.comment
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listPaymentMethods = async (_req: Request, res: Response): Promise<void> => {
    res.status(200).json({ success: true, data: this.service.listPaymentMethods() });
  };

  initiatePayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.initiatePayment(
        req.body?.orderId,
        req.body?.method,
        req.body?.amount
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  verifyPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.verifyPayment(
        req.body?.paymentId,
        req.body?.status,
        req.body?.gatewayRef
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  createSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.createSubscription(requireUserId(req), req.body ?? {});
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listSubscriptions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listSubscriptions(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.getSubscription(
        requireUserId(req),
        String(req.params.subscriptionId)
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  updateSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.updateSubscription(
        requireUserId(req),
        String(req.params.subscriptionId),
        req.body ?? {}
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  cancelSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.cancelSubscription(
        requireUserId(req),
        String(req.params.subscriptionId)
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  listNotifications = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.listNotifications(requireUserId(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  markNotificationRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.service.markNotificationRead(
        requireUserId(req),
        String(req.params.notificationId)
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  registerDeviceToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = this.service.registerDeviceToken(requireUserId(req), req.body?.token);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

  getFaqs = (_req: Request, res: Response): void => {
    res.status(200).json({ success: true, data: this.service.getContent("faqs") });
  };

  getAbout = (_req: Request, res: Response): void => {
    res.status(200).json({ success: true, data: this.service.getContent("about") });
  };

  getPrivacyPolicy = (_req: Request, res: Response): void => {
    res.status(200).json({ success: true, data: this.service.getContent("privacy-policy") });
  };

  getTerms = (_req: Request, res: Response): void => {
    res.status(200).json({ success: true, data: this.service.getContent("terms") });
  };
}
