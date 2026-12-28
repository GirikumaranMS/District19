export type UserRole = "customer" | "admin" | "production_staff" | "order_staff";

export interface ProfileRecord {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressRecord {
  id: string;
  userId: string;
  label: string | null;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
  user: ProfileRecord;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  profile: ProfileRecord;
}
