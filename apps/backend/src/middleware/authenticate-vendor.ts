import type { Request, Response, NextFunction } from "express";
import type { PrismaClient } from "../database/generated/client/client.js";
import type { UserAccessTokenClaims } from "@fillcart/shared-types";
import type { CryptoService } from "../modules/auth/services/crypto.service.js";
import { ForbiddenError, UnauthorizedError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export interface VendorAuthContext {
  userId: string;
  sessionId: string;
  accountType: string;
  userStatus: string;
  audience: string;
  vendorId: string | null;
  storeId: string | null;
  onboardingStatus: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      vendorAuth?: VendorAuthContext;
    }
  }
}

/**
 * Extracts Bearer token from Authorization header, or optionally `query.token`
 * for SSE/EventSource connections that cannot attach custom HTTP headers.
 */
function extractBearerToken(req: Request, allowQueryToken: boolean): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) return token;
  }

  if (allowQueryToken && typeof req.query.token === "string" && req.query.token.trim()) {
    return req.query.token.trim();
  }

  throw new UnauthorizedError("Missing or malformed Bearer token", ERROR_CODES.UNAUTHORIZED);
}

/**
 * Verifies Central Auth Ed25519 JWT and checks live SessionFamily state in Postgres.
 * Allows both `vendor-onboarding` and `vendor-backend` audiences.
 */
export function createAuthenticateVendor(
  prisma: PrismaClient,
  cryptoService: CryptoService,
  options?: { allowQueryToken?: boolean }
) {
  const allowQueryToken = options?.allowQueryToken ?? false;

  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req, allowQueryToken);
      const claims = cryptoService.verifyJwt<UserAccessTokenClaims>(token, {
        expectedAudience: ["vendor-onboarding", "vendor-backend"],
      });

      if (claims.token_use !== "access") {
        throw new UnauthorizedError("Invalid token usage claim", ERROR_CODES.INVALID_TOKEN);
      }

      if (claims.account_type !== "VENDOR_APPLICANT") {
        throw new ForbiddenError(
          "Account is not authorized for vendor portal access",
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
              vendorProfile: {
                select: {
                  id: true,
                  onboardingStatus: true,
                  store: {
                    select: {
                      id: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!session || session.userId !== claims.sub) {
        throw new UnauthorizedError("Session not found", ERROR_CODES.SESSION_REVOKED);
      }
      if (session.isRevoked) {
        throw new UnauthorizedError("Session has been revoked", ERROR_CODES.SESSION_REVOKED);
      }
      if (session.expiresAt <= new Date()) {
        throw new UnauthorizedError("Session has expired", ERROR_CODES.SESSION_EXPIRED);
      }
      if (session.user.status === "SUSPENDED") {
        throw new ForbiddenError("Account is suspended", ERROR_CODES.ACCOUNT_SUSPENDED);
      }
      if (session.user.status === "DEACTIVATED") {
        throw new ForbiddenError("Account is deactivated", ERROR_CODES.ACCOUNT_DEACTIVATED);
      }

      const audValue = Array.isArray(claims.aud) ? claims.aud[0] ?? "" : claims.aud;

      req.vendorAuth = {
        userId: claims.sub,
        sessionId: claims.session_id,
        accountType: claims.account_type,
        userStatus: session.user.status,
        audience: audValue,
        vendorId: session.user.vendorProfile?.id ?? null,
        storeId: session.user.vendorProfile?.store?.id ?? null,
        onboardingStatus: session.user.vendorProfile?.onboardingStatus ?? null,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Ensures the authenticated user has a VendorProfile and Store created.
 */
export function requireVendorStore(req: Request, _res: Response, next: NextFunction): void {
  const auth = req.vendorAuth;
  if (!auth) {
    next(new UnauthorizedError("Authentication required", ERROR_CODES.UNAUTHORIZED));
    return;
  }
  if (!auth.vendorId || !auth.storeId) {
    next(
      new ForbiddenError(
        "Complete vendor store onboarding before accessing store operations",
        ERROR_CODES.FORBIDDEN
      )
    );
    return;
  }
  next();
}
