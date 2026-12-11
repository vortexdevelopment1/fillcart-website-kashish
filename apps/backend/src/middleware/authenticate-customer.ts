import type { Request, Response, NextFunction } from "express";
import type { PrismaClient } from "../database/generated/client/client.js";
import type { UserAccessTokenClaims } from "@fillcart/shared-types";
import type { CryptoService } from "../modules/auth/services/crypto.service.js";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export interface CustomerAuthContext {
  userId: string;
  sessionId: string;
  accountType: string;
  userStatus: string;
  audience: string;
  customerId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      customerAuth?: CustomerAuthContext;
    }
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) return token;
  }

  throw new UnauthorizedError("Missing or malformed Bearer token", ERROR_CODES.UNAUTHORIZED);
}

/**
 * Verifies Central Auth Ed25519 JWT and checks live SessionFamily state in Postgres.
 * Ensures the authenticated user is a CUSTOMER.
 */
export function createAuthenticateCustomer(
  prisma: PrismaClient,
  cryptoService: CryptoService
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      const claims = cryptoService.verifyJwt<UserAccessTokenClaims>(token, {
        expectedAudience: ["customer-app", "customer-backend"],
      });

      if (claims.token_use !== "access") {
        throw new UnauthorizedError("Invalid token usage claim", ERROR_CODES.INVALID_TOKEN);
      }

      if (claims.account_type !== "CUSTOMER") {
        throw new ForbiddenError(
          "Account is not authorized for customer app access",
          ERROR_CODES.FORBIDDEN
        );
      }

      const session = await prisma.sessionFamily.findUnique({
        where: { id: claims.session_id },
        select: {
          isRevoked: true,
          expiresAt: true,
          userId: true,
          user: {
            select: {
              status: true,
              accountType: true,
              customerProfile: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      });

      if (!session || session.isRevoked || session.expiresAt < new Date()) {
        throw new UnauthorizedError("Session is expired or revoked", ERROR_CODES.SESSION_REVOKED);
      }

      if (session.userId !== claims.sub || session.user.accountType !== "CUSTOMER") {
        throw new ForbiddenError("Session user mismatch", ERROR_CODES.FORBIDDEN);
      }

      if (session.user.status !== "ACTIVE") {
        throw new ForbiddenError("Customer account is not active", ERROR_CODES.FORBIDDEN);
      }

      req.customerAuth = {
        userId: claims.sub,
        sessionId: claims.session_id,
        accountType: claims.account_type,
        userStatus: session.user.status,
        audience: Array.isArray(claims.aud) ? claims.aud[0] : claims.aud,
        customerId: session.user.customerProfile?.id ?? null,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Optional Customer authentication middleware.
 * If Authorization header is present, verifies Central Auth Ed25519 JWT and live SessionFamily.
 * If absent, proceeds cleanly as a guest request with `req.customerAuth = undefined`.
 */
export function createOptionalAuthenticateCustomer(
  prisma: PrismaClient,
  cryptoService: CryptoService
) {
  const authenticateCustomer = createAuthenticateCustomer(prisma, cryptoService);

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== "string" || authHeader.trim() === "") {
      next();
      return;
    }

    await authenticateCustomer(req, res, next);
  };
}
