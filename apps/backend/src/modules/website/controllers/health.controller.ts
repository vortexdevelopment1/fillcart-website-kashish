import type { Request, Response } from "express";

export function createHealthController() {
  return {
    getHealth: (_req: Request, res: Response): void => {
      res.status(200).json({
        success: true,
        data: { status: "ok" },
      });
    },
  };
}
