import type { Request, Response, NextFunction } from "express";
import type { PrismaClient } from "../database/generated/client/client.js";
import type { UserAccessTokenClaims } from "@fillcart/shared-types";
import type { CryptoService } from "../modules/auth/services/crypto.service.js";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export interface RiderAuthContext {
  userId: string;
  sessionId: string;
  accountType: string;
  userStatus: string;
  audience: string;
  roleName: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      riderAuth?: RiderAuthContext;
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
 * Allows both `rider-onboarding` and `rider-backend` audiences for RIDER_APPLICANT accounts.
 */
export function createAuthenticateRider(
  prisma: PrismaClient,
  cryptoService: CryptoService
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      const claims = cryptoService.verifyJwt<UserAccessTokenClaims>(token, {
        expectedAudience: ["rider-onboarding", "rider-backend"],
      });

      if (claims.token_use !== "access") {
        throw new UnauthorizedError("Invalid token usage claim", ERROR_CODES.INVALID_TOKEN);
      }

      if (claims.account_type !== "RIDER_APPLICANT") {
        throw new ForbiddenError(
          "Account is not authorized for rider portal access",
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
              role: {
                select: { name: true },
              },
            },
          },
        },
      });

      if (!session || session.isRevoked || session.expiresAt < new Date()) {
        throw new UnauthorizedError("Session is expired or revoked", ERROR_CODES.SESSION_REVOKED);
      }

      if (session.userId !== claims.sub || session.user.accountType !== "RIDER_APPLICANT") {
        throw new ForbiddenError("Session user mismatch", ERROR_CODES.FORBIDDEN);
      }

      if (session.user.status === "SUSPENDED" || session.user.status === "DEACTIVATED") {
        throw new ForbiddenError(
          `Rider account is ${session.user.status.toLowerCase()}`,
          ERROR_CODES.FORBIDDEN
        );
      }

      const roleName = session.user.role?.name ?? null;
      const isApprovedRider = session.user.status === "ACTIVE" && roleName === "RIDER";
      const isPendingOnboarding =
        session.user.status === "PENDING_APPROVAL" && roleName === null;

      if (!isApprovedRider && !isPendingOnboarding) {
        throw new ForbiddenError("Rider account state is not permitted", ERROR_CODES.FORBIDDEN);
      }

      req.riderAuth = {
        userId: claims.sub,
        sessionId: claims.session_id,
        accountType: claims.account_type,
        userStatus: session.user.status,
        audience: Array.isArray(claims.aud) ? claims.aud[0] : claims.aud,
        roleName,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}
