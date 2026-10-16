"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Check, Lock, ShieldCheck, Eye, EyeOff, User } from "lucide-react";

export default function AccountProfilePage() {
  const { user } = useAuth();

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

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
    }
  }, [user]);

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

    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters long.");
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
            placeholder="+91 98765 43210"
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
              New Password (min 6 characters)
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
    </div>
  );
}
