"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Check,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  User,
  Link2,
  Monitor,
  MailCheck,
  AlertCircle,
  MapPin,
  Trash2,
} from "lucide-react";

interface SavedCheckoutAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface LinkedAccount {
  id: string;
  provider: "google";
  email: string | null;
  createdAt: string;
}

interface ActiveSessionInfo {
  id: string;
  userAgent: string;
  ipAddress: string;
  loginMethod: string;
  lastActiveAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export default function AccountProfilePage() {
  const { user, refreshUser } = useAuth();

  // Profile Details State
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Email Verification, Connected OAuth & Active Sessions State
  const [emailVerified, setEmailVerified] = useState(Boolean(user?.emailVerified));
  const [hasPassword, setHasPassword] = useState(true);
  const [linkedAccounts, setLinkedAccounts] = useState<LinkedAccount[]>([]);
  const [providersConfigured, setProvidersConfigured] = useState({ google: false });
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [securityNotice, setSecurityNotice] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [isResendingVerify, setIsResendingVerify] = useState(false);

  // Saved Checkout Details State
  const [savedAddresses, setSavedAddresses] = useState<SavedCheckoutAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [addressNotice, setAddressNotice] = useState("");
  const [addressError, setAddressError] = useState("");
  const [removingAddressId, setRemovingAddressId] = useState<string | null>(null);

  const loadSecurityData = useCallback(async () => {
    setLoadingAddresses(true);
    try {
      const [accRes, sessRes, addrRes] = await Promise.all([
        fetch("/api/auth/oauth/accounts"),
        fetch("/api/auth/sessions"),
        fetch("/api/account/addresses"),
      ]);
      if (accRes.ok) {
        const accData = await accRes.json();
        setEmailVerified(Boolean(accData.emailVerified));
        setHasPassword(Boolean(accData.hasPassword));
        setLinkedAccounts(Array.isArray(accData.accounts) ? accData.accounts : []);
        if (accData.providersConfigured) setProvidersConfigured(accData.providersConfigured);
      }
      if (sessRes.ok) {
        const sessData = await sessRes.json();
        setSessions(Array.isArray(sessData.sessions) ? sessData.sessions : []);
      }
      if (addrRes.ok) {
        const addrData = await addrRes.json();
        setSavedAddresses(Array.isArray(addrData.addresses) ? addrData.addresses : []);
      }
    } catch {
      /* ignore background security fetch errors */
    } finally {
      setLoadingAddresses(false);
    }
  }, []);

  const handleRemoveSavedAddress = async (id: string) => {
    setRemovingAddressId(id);
    setAddressNotice("");
    setAddressError("");
    try {
      const res = await fetch(`/api/account/addresses/${id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "web" },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not remove saved checkout details");
      }
      setSavedAddresses((prev) => prev.filter((item) => item.id !== id));
      setAddressNotice("Saved checkout details removed.");
    } catch (err) {
      setAddressError(
        err instanceof Error ? err.message : "Could not remove saved checkout details"
      );
    } finally {
      setRemovingAddressId(null);
    }
  };

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      setEmailVerified(Boolean(user.emailVerified));
      void loadSecurityData();
    }
  }, [user, loadSecurityData]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("verified") === "1") {
      setSecurityNotice("Email address verified successfully.");
      void refreshUser?.();
    } else if (params.get("verify_error")) {
      setSecurityError(params.get("verify_error") || "Verification failed.");
    }
  }, [refreshUser]);

  const handleResendVerification = async () => {
    setIsResendingVerify(true);
    setSecurityError("");
    setSecurityNotice("");
    try {
      const res = await fetch("/api/auth/verify-email/resend", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSecurityNotice(data.verifyUrl ? `Verification email dispatched. Dev link: ${data.verifyUrl}` : data.message);
      } else {
        setSecurityError(data.message || "Could not send verification email.");
      }
    } catch {
      setSecurityError("Network error while resending verification.");
    } finally {
      setIsResendingVerify(false);
    }
  };

  const handleUnlinkAccount = async (provider: "google") => {
    setSecurityError("");
    setSecurityNotice("");
    try {
      const res = await fetch(`/api/auth/oauth/accounts?provider=${provider}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setSecurityNotice(`Disconnected ${provider} account.`);
        await loadSecurityData();
      } else {
        setSecurityError(data.message || "Could not disconnect provider.");
      }
    } catch {
      setSecurityError("Network error disconnecting provider.");
    }
  };

  const handleRevokeSession = async (idOrOthers: string) => {
    setSecurityError("");
    setSecurityNotice("");
    const query = idOrOthers === "others" ? "scope=others" : `id=${encodeURIComponent(idOrOthers)}`;
    try {
      const res = await fetch(`/api/auth/sessions?${query}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setSecurityNotice(data.message || "Session signed out.");
        await loadSecurityData();
      } else {
        setSecurityError(data.message || "Could not revoke session.");
      }
    } catch {
      setSecurityError("Network error revoking session.");
    }
  };

  // Handle Profile Update
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setIsSavingProfile(true);

    try {
      const res = await fetch("/api/auth/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setProfileSuccess("Profile details updated successfully.");
        setTimeout(() => setProfileSuccess(""), 4000);
      } else {
        setProfileError(data.message || "Failed to update profile.");
      }
    } catch (err: any) {
      setProfileError(err.message || "Network error. Please try again.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Handle Change Password
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword || !newPassword) {
      setPasswordError("Please fill in both current and new password.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setIsChangingPassword(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setPasswordSuccess("Password updated successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordSuccess(""), 5000);
      } else {
        setPasswordError(data.message || "Failed to update password.");
      }
    } catch (err: any) {
      setPasswordError(err.message || "Network error. Please try again.");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-10 max-w-2xl animate-fade-in">
      {/* ------------------------------------------------------------- */}
      {/* SECTION 1: PROFILE DETAILS */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-6">
        <div className="border-b border-[#222] pb-4">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-neutral-400" />
            <h2 className="text-xl font-black uppercase tracking-tight text-white">
              PROFILE DETAILS
            </h2>
          </div>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Update your personal contact details and communication phone number.
          </p>
        </div>

        {profileSuccess && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-400 text-xs font-mono flex items-center gap-2">
            <Check className="w-4 h-4 flex-shrink-0" />
            <span>{profileSuccess}</span>
          </div>
        )}

        {profileError && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
            ⚠️ {profileError}
          </div>
        )}

        <form onSubmit={handleProfileSubmit} className="space-y-4">
          <Input
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Your Full Name"
          />

          <Input
            label="Email Address"
            type="email"
            value={email}
            disabled
            helperText="Email is securely tied to your order history and account ID."
          />

          <Input
            label="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 94453 77955"
            helperText="Used for automated courier dispatch and tracking updates via WhatsApp/SMS."
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSavingProfile}
              className="text-xs tracking-wider"
            >
              SAVE PROFILE
            </Button>
          </div>
        </form>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 2: CHANGE PASSWORD & SECURITY */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-6 pt-6 border-t border-[#222]">
        <div className="border-b border-[#222] pb-4">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-black uppercase tracking-tight text-white">
              CHANGE PASSWORD
            </h2>
          </div>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Keep your account secure with a strong, updated password.
          </p>
        </div>

        {passwordSuccess && (
          <div className="p-3.5 bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs font-mono flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 flex-shrink-0 text-emerald-400" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        {passwordError && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
            ⚠️ {passwordError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          {/* Current Password */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Current Password
            </label>
            <div className="relative">
              <Input
                type={showCurrent ? "text" : "password"}
                placeholder="Enter your current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="absolute right-3 top-3 text-neutral-400 hover:text-white"
                tabIndex={-1}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              New Password (min 8 characters)
            </label>
            <div className="relative">
              <Input
                type={showNew ? "text" : "password"}
                placeholder="Enter new strong password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute right-3 top-3 text-neutral-400 hover:text-white"
                tabIndex={-1}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Confirm New Password */}
          <Input
            label="Confirm New Password"
            type="password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            helperText={
              newPassword && confirmPassword && newPassword !== confirmPassword
                ? "Passwords do not match."
                : undefined
            }
          />

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isChangingPassword}
              className="text-xs tracking-wider"
            >
              UPDATE PASSWORD
            </Button>
          </div>
        </form>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SECTION 3: EMAIL VERIFICATION, CONNECTED SSO & ACTIVE DEVICES */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-6 pt-6 border-t border-[#222]">
        <div className="border-b border-[#222] pb-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-emerald-400" />
            <h2 className="text-xl font-black uppercase tracking-tight text-white">
              CONNECTED ACCOUNTS & SESSIONS
            </h2>
          </div>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Verify your email, manage linked Google SSO accounts, and sign out active devices.
          </p>
        </div>

        {securityNotice && (
          <div className="p-3 bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs font-mono break-all">
            {securityNotice}
          </div>
        )}
        {securityError && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
            {securityError}
          </div>
        )}

        {/* Email verification status */}
        <div className="p-4 bg-[#141414] border border-[#242424] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {emailVerified ? (
              <MailCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold uppercase text-white">
                Email Verification: {emailVerified ? "Verified" : "Unverified"}
              </div>
              <div className="text-[11px] font-mono text-neutral-400">
                {emailVerified
                  ? "Your email ownership is confirmed."
                  : "Confirm your email to claim any previous guest orders under this email."}
              </div>
            </div>
          </div>
          {!emailVerified && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleResendVerification}
              isLoading={isResendingVerify}
              className="text-[11px]"
            >
              RESEND VERIFICATION
            </Button>
          )}
        </div>

        {/* Linked SSO providers */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
            Social Sign-In Providers
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {(["google"] as const).map((provider) => {
              const linked = linkedAccounts.find((a) => a.provider === provider);
              const configured = providersConfigured[provider];
              const canUnlink =
                hasPassword || linkedAccounts.filter((a) => a.provider !== provider).length > 0;
              return (
                <div
                  key={provider}
                  className="p-3.5 bg-[#141414] border border-[#242424] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold uppercase text-white">{provider}</div>
                    <div className="text-[11px] font-mono text-neutral-400 truncate max-w-[170px]">
                      {linked ? linked.email || "Connected" : configured ? "Not connected" : "Not configured"}
                    </div>
                  </div>
                  {linked ? (
                    <button
                      type="button"
                      disabled={!canUnlink}
                      onClick={() => handleUnlinkAccount(provider)}
                      title={!canUnlink ? "Set a password before unlinking your last login method" : undefined}
                      className="px-2.5 py-1 text-[11px] font-bold uppercase border border-red-800/70 text-red-400 hover:bg-red-950/30 disabled:opacity-40"
                    >
                      Disconnect
                    </button>
                  ) : configured ? (
                    <a
                      href={`/api/auth/oauth/${provider}?redirect=/account/profile`}
                      className="px-2.5 py-1 text-[11px] font-bold uppercase border border-neutral-600 text-white hover:bg-white hover:text-black"
                    >
                      Connect
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Active sessions */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-2">
              <Monitor className="w-4 h-4 text-neutral-400" />
              <span>Active Sessions ({sessions.length})</span>
            </h3>
            {sessions.length > 1 && (
              <button
                type="button"
                onClick={() => handleRevokeSession("others")}
                className="text-[11px] font-mono underline text-neutral-400 hover:text-white"
              >
                Sign out all other devices
              </button>
            )}
          </div>
          <div className="space-y-2">
            {sessions.length === 0 ? (
              <p className="text-xs font-mono text-neutral-500">No tracked device sessions yet.</p>
            ) : (
              sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-3 bg-[#141414] border border-[#242424] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white flex items-center gap-2">
                      <span className="truncate max-w-[260px]">{s.userAgent}</span>
                      {s.isCurrent && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-950 text-emerald-300 border border-emerald-800">
                          THIS DEVICE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-neutral-400">
                      IP: {s.ipAddress} · Method: {s.loginMethod} · Active:{" "}
                      {new Date(s.lastActiveAt).toLocaleString()}
                    </div>
                  </div>
                  {!s.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleRevokeSession(s.id)}
                      className="px-2.5 py-1 text-[11px] font-bold uppercase border border-neutral-700 text-neutral-300 hover:text-white hover:border-white shrink-0"
                    >
                      Sign Out
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Saved Checkout Details */}
      <div className="bg-[#0D0D0D] border border-[#222] rounded-2xl p-6 md:p-8 space-y-5">
        <div className="border-b border-[#222] pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-400/10 flex items-center justify-center text-amber-400">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-white">
                Saved Checkout Details
              </h2>
              <p className="text-[11px] font-mono text-neutral-400 mt-0.5">
                Used to auto-fill checkout for faster future orders.
              </p>
            </div>
          </div>
        </div>

        {addressNotice && (
          <div className="p-3 bg-emerald-950/30 border border-emerald-900/50 text-emerald-300 text-xs font-mono">
            {addressNotice}
          </div>
        )}
        {addressError && (
          <div className="p-3 bg-red-950/30 border border-red-900/50 text-red-400 text-xs font-mono">
            {addressError}
          </div>
        )}

        {loadingAddresses ? (
          <p className="text-xs font-mono text-neutral-500">Loading saved details...</p>
        ) : savedAddresses.length === 0 ? (
          <p className="text-xs font-mono text-neutral-500">
            No saved checkout details yet. Check &ldquo;Save these details for future orders&rdquo;
            during checkout to save them here.
          </p>
        ) : (
          <div className="space-y-3">
            {savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className="p-4 rounded-xl bg-[#141414] border border-[#242424] flex items-start justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-white uppercase tracking-wide">
                      {addr.fullName}
                    </span>
                    {addr.isDefault && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/40">
                        DEFAULT
                      </span>
                    )}
                  </div>
                  <p className="text-neutral-300 font-mono text-[11px] leading-relaxed">
                    {addr.addressLine1}
                    {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                  </p>
                  <p className="text-neutral-400 font-mono text-[11px]">
                    {addr.city}, {addr.state} — {addr.postalCode}
                  </p>
                  <p className="text-neutral-400 font-mono text-[11px]">Mobile: {addr.phone}</p>
                </div>
                <button
                  type="button"
                  disabled={removingAddressId === addr.id}
                  onClick={() => handleRemoveSavedAddress(addr.id)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold uppercase border border-neutral-700 text-neutral-300 hover:text-red-300 hover:border-red-500/60 flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{removingAddressId === addr.id ? "Removing..." : "Remove"}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
