import { getSupabaseAdmin } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/api-response.js";
import type {
  AddressRecord,
  AuthSessionResult,
  ProfileRecord,
  UserRole,
} from "./auth.types.js";

export interface AuthRepository {
  verifyToken(accessToken: string): Promise<{ userId: string; email: string } | null>;
  signUpCustomer(input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }): Promise<{ profile: ProfileRecord; verificationRequired: boolean }>;
  signIn(input: { email: string; password: string }): Promise<AuthSessionResult>;
  signOut(accessToken: string): Promise<void>;
  sendPasswordReset(email: string, redirectTo: string): Promise<void>;
  findProfileById(userId: string): Promise<ProfileRecord | null>;
  updateProfile(
    userId: string,
    patch: { fullName?: string; phone?: string | null; avatarUrl?: string | null }
  ): Promise<ProfileRecord>;
  setUserRole(targetUserId: string, role: UserRole, actorId: string): Promise<ProfileRecord>;
  listAddresses(userId: string): Promise<AddressRecord[]>;
  createAddress(
    userId: string,
    input: Omit<AddressRecord, "id" | "userId" | "createdAt" | "updatedAt">
  ): Promise<AddressRecord>;
  updateAddress(
    userId: string,
    addressId: string,
    patch: Partial<Omit<AddressRecord, "id" | "userId" | "createdAt" | "updatedAt">>
  ): Promise<AddressRecord>;
  deleteAddress(userId: string, addressId: string): Promise<void>;
}

function mapProfileRow(row: any): ProfileRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone ?? null,
    role: row.role as UserRole,
    avatarUrl: row.avatar_url ?? null,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAddressRow(row: any): AddressRecord {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label ?? null,
    fullName: row.full_name,
    phone: row.phone,
    addressLine1: row.address_line_1,
    addressLine2: row.address_line_2 ?? null,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country || "India",
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseAuthRepository implements AuthRepository {
  private requireClient() {
    const sb = getSupabaseAdmin();
    if (!sb) {
      throw new AppError(
        503,
        "SUPABASE_NOT_CONFIGURED",
        "Supabase credentials (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) are not configured."
      );
    }
    return sb;
  }

  async verifyToken(accessToken: string) {
    const sb = this.requireClient();
    const { data, error } = await sb.auth.getUser(accessToken);
    if (error || !data.user) {
      return null;
    }
    return {
      userId: data.user.id,
      email: data.user.email || "",
    };
  }

  async signUpCustomer(input: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) {
    const sb = this.requireClient();
    const { data, error } = await sb.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: false,
      user_metadata: { full_name: input.fullName, phone: input.phone || null },
    });

    if (error || !data.user) {
      const status = /already|exists/i.test(error?.message || "") ? 409 : 400;
      throw new AppError(status, "REGISTRATION_FAILED", error?.message || "Could not register account.");
    }

    // Always force 'customer' role server-side on registration
    const { data: profileRow, error: profileErr } = await sb
      .from("profiles")
      .upsert({
        id: data.user.id,
        email: input.email,
        full_name: input.fullName,
        phone: input.phone || null,
        role: "customer",
      })
      .select("*")
      .single();

    if (profileErr || !profileRow) {
      throw new AppError(500, "PROFILE_CREATE_FAILED", "Account created but profile initialization failed.");
    }

    return {
      profile: mapProfileRow(profileRow),
      verificationRequired: !data.user.email_confirmed_at,
    };
  }

  async signIn(input: { email: string; password: string }): Promise<AuthSessionResult> {
    const sb = this.requireClient();
    const { data, error } = await sb.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    if (error || !data.session || !data.user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }

    const profile = await this.findProfileById(data.user.id);
    if (!profile) {
      throw new AppError(403, "PROFILE_MISSING", "User profile is not provisioned.");
    }
    if (!profile.isActive) {
      throw new AppError(403, "ACCOUNT_DISABLED", "This account has been disabled.");
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at ?? null,
      user: profile,
    };
  }

  async signOut(_accessToken: string): Promise<void> {
    const sb = this.requireClient();
    await sb.auth.signOut();
  }

  async sendPasswordReset(email: string): Promise<void> {
    const sb = this.requireClient();
    const base = env.FRONTEND_URL.split(",")[0].trim().replace(/\/$/, "");
    await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${base}/forgot-password`,
    });
  }

  async findProfileById(userId: string): Promise<ProfileRecord | null> {
    const sb = this.requireClient();
    const { data, error } = await sb.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (error) {
      throw new AppError(500, "PROFILE_LOOKUP_FAILED", "Failed to load user profile.");
    }
    return data ? mapProfileRow(data) : null;
  }

  async updateProfile(
    userId: string,
    patch: { fullName?: string; phone?: string | null; avatarUrl?: string | null }
  ): Promise<ProfileRecord> {
    const sb = this.requireClient();
    const payload: Record<string, unknown> = {};
    if (patch.fullName !== undefined) payload.full_name = patch.fullName;
    if (patch.phone !== undefined) payload.phone = patch.phone;
    if (patch.avatarUrl !== undefined) payload.avatar_url = patch.avatarUrl;

    const { data, error } = await sb
      .from("profiles")
      .update(payload)
      .eq("id", userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(400, "PROFILE_UPDATE_FAILED", error?.message || "Failed to update profile.");
    }
    return mapProfileRow(data);
  }

  async setUserRole(targetUserId: string, role: UserRole, actorId: string): Promise<ProfileRecord> {
    const sb = this.requireClient();
    const existing = await this.findProfileById(targetUserId);
    if (!existing) {
      throw new AppError(404, "USER_NOT_FOUND", "Target user profile not found.");
    }

    const { data, error } = await sb
      .from("profiles")
      .update({ role })
      .eq("id", targetUserId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(400, "ROLE_UPDATE_FAILED", error?.message || "Failed to update user role.");
    }

    await sb.from("audit_logs").insert({
      actor_id: actorId,
      actor_role: "admin",
      action: "ROLE_ASSIGNMENT",
      entity_type: "profile",
      entity_id: targetUserId,
      before_state: { role: existing.role },
      after_state: { role },
    });

    return mapProfileRow(data);
  }

  async listAddresses(userId: string): Promise<AddressRecord[]> {
    const sb = this.requireClient();
    const { data, error } = await sb
      .from("addresses")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError(500, "ADDRESS_LIST_FAILED", "Failed to load addresses.");
    }
    return (data || []).map(mapAddressRow);
  }

  async createAddress(
    userId: string,
    input: Omit<AddressRecord, "id" | "userId" | "createdAt" | "updatedAt">
  ): Promise<AddressRecord> {
    const sb = this.requireClient();
    if (input.isDefault) {
      await sb.from("addresses").update({ is_default: false }).eq("user_id", userId);
    }

    const { data, error } = await sb
      .from("addresses")
      .insert({
        user_id: userId,
        label: input.label,
        full_name: input.fullName,
        phone: input.phone,
        address_line_1: input.addressLine1,
        address_line_2: input.addressLine2,
        city: input.city,
        state: input.state,
        postal_code: input.postalCode,
        country: input.country,
        is_default: input.isDefault,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(400, "ADDRESS_CREATE_FAILED", error?.message || "Failed to save address.");
    }
    return mapAddressRow(data);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    patch: Partial<Omit<AddressRecord, "id" | "userId" | "createdAt" | "updatedAt">>
  ): Promise<AddressRecord> {
    const sb = this.requireClient();
    if (patch.isDefault) {
      await sb.from("addresses").update({ is_default: false }).eq("user_id", userId);
    }

    const payload: Record<string, unknown> = {};
    if (patch.label !== undefined) payload.label = patch.label;
    if (patch.fullName !== undefined) payload.full_name = patch.fullName;
    if (patch.phone !== undefined) payload.phone = patch.phone;
    if (patch.addressLine1 !== undefined) payload.address_line_1 = patch.addressLine1;
    if (patch.addressLine2 !== undefined) payload.address_line_2 = patch.addressLine2;
    if (patch.city !== undefined) payload.city = patch.city;
    if (patch.state !== undefined) payload.state = patch.state;
    if (patch.postalCode !== undefined) payload.postal_code = patch.postalCode;
    if (patch.country !== undefined) payload.country = patch.country;
    if (patch.isDefault !== undefined) payload.is_default = patch.isDefault;

    const { data, error } = await sb
      .from("addresses")
      .update(payload)
      .eq("id", addressId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle();

    if (error) {
      throw new AppError(400, "ADDRESS_UPDATE_FAILED", error.message);
    }
    if (!data) {
      throw new AppError(404, "ADDRESS_NOT_FOUND", "Address not found.");
    }
    return mapAddressRow(data);
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    const sb = this.requireClient();
    const { data, error } = await sb
      .from("addresses")
      .delete()
      .eq("id", addressId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();

    if (error) {
      throw new AppError(400, "ADDRESS_DELETE_FAILED", error.message);
    }
    if (!data) {
      throw new AppError(404, "ADDRESS_NOT_FOUND", "Address not found.");
    }
  }
}
