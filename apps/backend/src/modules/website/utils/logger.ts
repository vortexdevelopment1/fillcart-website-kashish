import { getLogger } from "../../../utils/logger.js";

export const logger = {
  info(message: string, meta?: unknown): void {
    getLogger().info(meta ?? {}, message);
  },
  warn(message: string, meta?: unknown): void {
    getLogger().warn(meta ?? {}, message);
  },
  error(message: string, meta?: unknown): void {
    getLogger().error(meta ?? {}, message);
  },
  debug(message: string, meta?: unknown): void {
    getLogger().debug(meta ?? {}, message);
  },
};
