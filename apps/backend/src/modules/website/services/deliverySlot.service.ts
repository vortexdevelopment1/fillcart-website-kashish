import {
  generateDeliverySlots,
  type DeliverySlot,
  type GenerateDeliverySlotsOptions,
} from "../config/deliverySlots.js";

export class DeliverySlotService {
  async getDeliverySlots({ days = 2 }: GenerateDeliverySlotsOptions = {}): Promise<DeliverySlot[]> {
    return generateDeliverySlots({ days });
  }
}
