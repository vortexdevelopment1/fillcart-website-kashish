import type { Response } from "express";

export type VendorEventType =
  | "connected"
  | "order.created"
  | "order.updated"
  | "order.cancelled"
  | "store.status_changed"
  | "heartbeat";

export interface VendorRealtimeEvent<T = unknown> {
  id: string;
  type: VendorEventType;
  storeId: string;
  timestamp: string;
  data: T;
}

/**
 * Lightweight in-process SSE connection hub keyed by storeId for sub-millisecond
 * push delivery of new incoming orders and order state updates.
 * Can be backed by Redis Pub/Sub when scaling across multiple backend instances.
 */
export class VendorOrderEventBus {
  private readonly clientsByStore = new Map<string, Set<Response>>();

  public subscribe(storeId: string, res: Response): () => void {
    let set = this.clientsByStore.get(storeId);
    if (!set) {
      set = new Set<Response>();
      this.clientsByStore.set(storeId, set);
    }
    set.add(res);

    return () => {
      const current = this.clientsByStore.get(storeId);
      if (!current) return;
      current.delete(res);
      if (current.size === 0) {
        this.clientsByStore.delete(storeId);
      }
    };
  }

  public publish<T>(event: VendorRealtimeEvent<T>): number {
    const subscribers = this.clientsByStore.get(event.storeId);
    if (!subscribers || subscribers.size === 0) {
      return 0;
    }

    const serialized =
      `id: ${event.id}\n` +
      `event: ${event.type}\n` +
      `data: ${JSON.stringify(event)}\n\n`;

    let delivered = 0;
    for (const res of subscribers) {
      if (!res.writableEnded) {
        res.write(serialized);
        delivered++;
      }
    }
    return delivered;
  }

  public getSubscriberCount(storeId: string): number {
    return this.clientsByStore.get(storeId)?.size ?? 0;
  }
}
