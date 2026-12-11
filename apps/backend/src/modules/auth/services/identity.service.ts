import crypto from "node:crypto";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { PasswordService } from "./password.service.js";
import { SessionService } from "./session.service.js";
import type { OtpService } from "./otp.service.js";


import {
  UnauthorizedError,
  BadRequestError,
  ForbiddenError,
} from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type { RegisterRequest, LoginRequest, OtpLoginRequest } from "@fillcart/validations";
import type { AuthTokens } from "@fillcart/shared-types";

export interface AuthenticatedUserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  accountType: string;
  status: string;
}

export class IdentityService {
  constructor(
    private prisma: PrismaClient,
    private sessionService: SessionService
  ) {}

  /**
   * Registers a new user account with normalized email and password.
   * Prohibits public creation of ADMIN or operational VENDOR/RIDER accounts.
   */
  public async register(
    data: RegisterRequest,
    clientInfo?: { ipAddress?: string; userAgent?: string }
  ): Promise<{ userId: string; tokens: AuthTokens }> {
    const emailNormalized = data.email.trim().toLowerCase();

    // Prevent public creation of ADMIN
    if (data.accountType === ("ADMIN" as string)) {
      throw new ForbiddenError(
        "Administrative accounts cannot be registered publicly",
        ERROR_CODES.FORBIDDEN
      );
    }

    // Check for duplicate normalized email
    const existing = await this.prisma.user.findUnique({
      where: { emailNormalized },
    });
    if (existing) {
      throw new BadRequestError("An account with this email already exists", ERROR_CODES.USER_ALREADY_EXISTS);
    }

    // Hash using approved Argon2id
    const hashedPassword = await PasswordService.hashPassword(data.password);
    const userId = crypto.randomUUID();

    // Determine default role and approval status
    let status: "ACTIVE" | "PENDING_APPROVAL" = "ACTIVE";
    let roleName = "CUSTOMER";

    if (data.accountType === "VENDOR_APPLICANT" || data.accountType === "RIDER_APPLICANT") {
      status = "PENDING_APPROVAL";
      // Applicant accounts have roleId = null until approved by admin
      roleName = "";
    }

    const role = roleName ? await this.prisma.role.findUnique({ where: { name: roleName } }) : null;

    await this.prisma.$transaction(async (tx) => {
      // 1. Create User
      await tx.user.create({
        data: {
          id: userId,
          emailNormalized,
          displayEmail: data.email,
          fullName: data.fullName,
          phone: data.phone,
          accountType: data.accountType,
          status,
          roleId: role?.id ?? null,
        },
      });

      // 2. Create Credential with Argon2id hash
      await tx.credential.create({
        data: {
          id: crypto.randomUUID(),
          userId,
          type: "PASSWORD",
          secretHash: hashedPassword,
          failedAttempts: 0,
        },
      });
    });

    const tokens = await this.sessionService.createSession(userId, clientInfo);

    return {
      userId,
      tokens,
    };
  }

  /**
   * Authenticates user via normalized email and password.
   * Implements progressive lockout (5 failed attempts -> 15-minute lockout).
   * Prevents account existence leakage.
   * Seamlessly upgrades legacy PBKDF2 hashes to Argon2id on successful login.
   */
  public async login(
    data: LoginRequest,
    clientInfo?: { ipAddress?: string; userAgent?: string }
  ): Promise<AuthTokens> {
    const emailNormalized = data.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { emailNormalized },
      include: {
        credentials: { where: { type: "PASSWORD" } },
      },
    });

    // Account Enumeration Defense: If user not found, perform dummy verification to balance timing
    if (!user || user.credentials.length === 0 || !user.credentials[0]) {
      await PasswordService.verifyPassword(
        "dummy-password",
        "$argon2id$v=19$m=65536,t=3,p=1$dummySaltForAntiTiming123$dummyHashValueForConstantTimeOp"
      );
      throw new UnauthorizedError("Invalid email or password", ERROR_CODES.INVALID_CREDENTIALS);
    }

    const credential = user.credentials[0];
    const now = new Date();

    // Check progressive lockout
    if (credential.lockedUntil && now < credential.lockedUntil) {
      const waitMinutes = Math.ceil((credential.lockedUntil.getTime() - now.getTime()) / (60 * 1000));
      throw new ForbiddenError(
        `Account is temporarily locked due to consecutive failed attempts. Try again in ${waitMinutes} minutes.`,
        ERROR_CODES.ACCOUNT_LOCKED
      );
    }

    const { valid, needsRehash } = await PasswordService.verifyPassword(data.password, credential.secretHash);

    if (!valid) {
      const newFailedAttempts = credential.failedAttempts + 1;
      let lockedUntil: Date | null = null;

      if (newFailedAttempts >= 5) {
        lockedUntil = new Date(now.getTime() + 15 * 60 * 1000); // 15-minute lockout
      }

      await this.prisma.credential.update({
        where: { id: credential.id },
        data: {
          failedAttempts: newFailedAttempts,
          lockedUntil,
        },
      });

      throw new UnauthorizedError("Invalid email or password", ERROR_CODES.INVALID_CREDENTIALS);
    }

    // Successful login: Reset failed attempts
    const updateData: { failedAttempts: number; lockedUntil: null; secretHash?: string } = {
      failedAttempts: 0,
      lockedUntil: null,
    };

    // Rehash-on-success: Upgrade legacy hash to Argon2id
    if (needsRehash) {
      updateData.secretHash = await PasswordService.hashPassword(data.password);
    }

    await this.prisma.credential.update({
      where: { id: credential.id },
      data: updateData,
    });

    return await this.sessionService.createSession(user.id, clientInfo);
  }

  /**
   * Resolves the authenticated principal's safe profile strictly from their verified access token.
   */
  public async getCurrentUser(accessToken: string): Promise<AuthenticatedUserProfile> {
    const { userId } = await this.sessionService.verifyAccessToken(accessToken);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        displayEmail: true,
        emailNormalized: true,
        phone: true,
        accountType: true,
        status: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError("User does not exist", ERROR_CODES.UNAUTHORIZED);
    }

    if (user.status === "SUSPENDED") {
      throw new ForbiddenError("Account is suspended", ERROR_CODES.ACCOUNT_SUSPENDED);
    }
    if (user.status === "DEACTIVATED") {
      throw new ForbiddenError("Account is deactivated", ERROR_CODES.ACCOUNT_DEACTIVATED);
    }

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.displayEmail ?? user.emailNormalized,
      phone: user.phone ?? null,
      accountType: user.accountType,
      status: user.status,
    };
  }

  /**
   * Authenticates or registers a phone-based principal (e.g., Vendor App 4-digit OTP login)
   * after verifying the Central Auth OTP challenge, and mints a live session.
   */
  public async loginWithPhoneOtp(
    data: OtpLoginRequest,
    otpService: OtpService,
    clientInfo?: { ipAddress?: string; userAgent?: string }
  ): Promise<{
    userId: string;
    isNewUser: boolean;
    onboardingStatus: string | null;
    tokens: AuthTokens;
  }> {
    const phoneNormalized = data.phone.trim();

    // 1. Verify OTP challenge (for LOGIN purpose)
    await otpService.verifyOtp({
      challengeId: data.challengeId,
      otp: data.otp,
      phone: phoneNormalized,
      accountType: data.accountType,
      purpose: "LOGIN",
    });

    // 2. Lookup or provision account scoped by (phone, accountType)
    let isNewUser = false;
    let user = await this.prisma.user.findFirst({
      where: {
        phone: phoneNormalized,
        accountType: data.accountType,
      },
      include: {
        vendorProfile: {
          select: { id: true, onboardingStatus: true },
        },
      },
    });

    if (!user) {
      isNewUser = true;
      const userId = crypto.randomUUID();
      const digits = phoneNormalized.replace(/[^0-9]/g, "");
      const syntheticEmail = `${data.accountType.toLowerCase()}_${digits}@phone.fillcart.internal`;
      const isApplicant =
        data.accountType === "VENDOR_APPLICANT" || data.accountType === "RIDER_APPLICANT";

      const role = isApplicant
        ? null
        : await this.prisma.role.findUnique({ where: { name: "CUSTOMER" } });

      user = await this.prisma.$transaction(async (tx) => {
        const createdUser = await tx.user.create({
          data: {
            id: userId,
            emailNormalized: syntheticEmail,
            displayEmail: null,
            fullName: data.fullName?.trim() || "Fillcart Partner",
            phone: phoneNormalized,
            accountType: data.accountType,
            status: isApplicant ? "PENDING_APPROVAL" : "ACTIVE",
            roleId: role?.id ?? null,
          },
        });

        let vendorProfile: { id: string; onboardingStatus: string } | null = null;
        if (data.accountType === "VENDOR_APPLICANT") {
          const vendorCode = `VND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
          vendorProfile = await tx.vendorProfile.create({
            data: {
              id: crypto.randomUUID(),
              userId: createdUser.id,
              vendorCode,
              ownerFullName: createdUser.fullName,
              contactPhone: phoneNormalized,
              onboardingStatus: "NOT_STARTED",
              onboardingStep: 1,
            },
            select: { id: true, onboardingStatus: true },
          });
        }

        return {
          ...createdUser,
          vendorProfile: vendorProfile
            ? {
                id: vendorProfile.id,
                onboardingStatus: vendorProfile.onboardingStatus as any,
              }
            : null,
        };
      });
    } else if (data.accountType === "VENDOR_APPLICANT" && !user.vendorProfile) {
      const vendorCode = `VND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const vp = await this.prisma.vendorProfile.create({
        data: {
          id: crypto.randomUUID(),
          userId: user.id,
          vendorCode,
          ownerFullName: user.fullName,
          contactPhone: phoneNormalized,
          onboardingStatus: "NOT_STARTED",
          onboardingStep: 1,
        },
        select: { id: true, onboardingStatus: true },
      });
      user = { ...user, vendorProfile: vp };
    }

    if (user.status !== "ACTIVE" && user.status !== "PENDING_APPROVAL") {
      throw new ForbiddenError(
        `Account is ${user.status.toLowerCase()} and cannot sign in`,
        ERROR_CODES.FORBIDDEN
      );
    }

    const tokens = await this.sessionService.createSession(user.id, clientInfo);

    return {
      userId: user.id,
      isNewUser,
      onboardingStatus: user.vendorProfile?.onboardingStatus ?? null,
      tokens,
    };
  }
}
