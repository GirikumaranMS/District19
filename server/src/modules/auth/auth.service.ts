import { AppError } from "../../utils/api-response.js";
import type { AuthRepository } from "./auth.repository.js";
import type { AuthenticatedUser, ProfileRecord, UserRole } from "./auth.types.js";
import { env } from "../../config/env.js";

export class AuthService {
  constructor(private readonly repo: AuthRepository) {}

  async authenticateToken(accessToken: string): Promise<AuthenticatedUser> {
    const tokenUser = await this.repo.verifyToken(accessToken);
    if (!tokenUser) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid or expired authentication token.");
    }

    const profile = await this.repo.findProfileById(tokenUser.userId);
    if (!profile) {
      throw new AppError(401, "UNAUTHORIZED", "User profile not found.");
    }
    if (!profile.isActive) {
      throw new AppError(403, "ACCOUNT_DISABLED", "Account is deactivated.");
    }

    return {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      profile,
    };
  }

  register(input: { email: string; password: string; fullName: string; phone?: string }) {
    return this.repo.signUpCustomer(input);
  }

  login(input: { email: string; password: string }) {
    return this.repo.signIn(input);
  }

  logout(accessToken: string) {
    return this.repo.signOut(accessToken);
  }

  async forgotPassword(email: string) {
    const base = env.FRONTEND_URL.split(",")[0].trim().replace(/\/$/, "");
    await this.repo.sendPasswordReset(email, `${base}/forgot-password`);
    return {
      message: "If an account exists for that email, password reset instructions have been sent.",
    };
  }

  getProfile(userId: string): Promise<ProfileRecord | null> {
    return this.repo.findProfileById(userId);
  }

  updateProfile(
    userId: string,
    patch: { fullName?: string; phone?: string | null; avatarUrl?: string | null }
  ) {
    return this.repo.updateProfile(userId, patch);
  }

  assignRole(targetUserId: string, role: UserRole, actorId: string) {
    return this.repo.setUserRole(targetUserId, role, actorId);
  }

  listAddresses(userId: string) {
    return this.repo.listAddresses(userId);
  }

  createAddress(
    userId: string,
    input: {
      label?: string | null;
      fullName: string;
      phone: string;
      addressLine1: string;
      addressLine2?: string | null;
      city: string;
      state: string;
      postalCode: string;
      country: string;
      isDefault: boolean;
    }
  ) {
    return this.repo.createAddress(userId, {
      ...input,
      label: input.label ?? null,
      addressLine2: input.addressLine2 ?? null,
    });
  }

  updateAddress(
    userId: string,
    addressId: string,
    patch: Record<string, unknown>
  ) {
    return this.repo.updateAddress(userId, addressId, patch);
  }

  deleteAddress(userId: string, addressId: string) {
    return this.repo.deleteAddress(userId, addressId);
  }
}
