import type { Request, Response, NextFunction } from "express";
import type { PrismaClient } from "../database/generated/client/client.js";
import type { UserAccessTokenClaims } from "@fillcart/shared-types";
import type { CryptoService } from "../modules/auth/services/crypto.service.js";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export interface AdminAuthContext {
  userId: string;
  sessionId: string;
  accountType: string;
  userStatus: string;
  audience: string;
  roleName: string | null;
  profileIds: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminAuth?: AdminAuthContext;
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
 * Verifies Central Auth Ed25519 JWT and checks live SessionFamily, Role, and PermissionProfile state.
 * Requires ADMIN accountType with ACTIVE status.
 */
export function createAuthenticateAdmin(
  prisma: PrismaClient,
  cryptoService: CryptoService
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      const claims = cryptoService.verifyJwt<UserAccessTokenClaims>(token, {
        expectedAudience: "admin-backend",
      });

      if (claims.token_use !== "access") {
        throw new UnauthorizedError("Invalid token usage claim", ERROR_CODES.INVALID_TOKEN);
      }

      if (claims.account_type !== "ADMIN") {
        throw new ForbiddenError(
          "Account is not authorized for admin portal access",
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
              adminProfileAssignments: {
                select: {
                  profileId: true,
                },
              },
            },
          },
        },
      });

      if (!session || session.isRevoked || session.expiresAt < new Date()) {
        throw new UnauthorizedError("Session is expired or revoked", ERROR_CODES.SESSION_REVOKED);
      }

      if (session.userId !== claims.sub || session.user.accountType !== "ADMIN") {
        throw new ForbiddenError("Session user mismatch", ERROR_CODES.FORBIDDEN);
      }

      if (session.user.status !== "ACTIVE") {
        throw new ForbiddenError("Admin account is not active", ERROR_CODES.FORBIDDEN);
      }

      req.adminAuth = {
        userId: claims.sub,
        sessionId: claims.session_id,
        accountType: claims.account_type,
        userStatus: session.user.status,
        audience: Array.isArray(claims.aud) ? claims.aud[0] : claims.aud,
        roleName: session.user.role?.name ?? null,
        profileIds: session.user.adminProfileAssignments.map((a) => a.profileId),
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}
