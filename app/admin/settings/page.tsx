"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Settings,
  Mail,
  Smartphone,
  Bell,
  Instagram,
  Share2,
  Sliders,
  Check,
  RefreshCw,
  Send,
  ShieldCheck,
  Zap,
  Globe,
  Truck,
  Eye,
  Activity,
  AlertCircle,
  Sparkles,
  KeyRound,
  UserPlus,
  Lock,
  QrCode,
  Copy,
  Ruler,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAdminTheme } from "@/lib/store/admin-theme-context";
import { useAdminAuth } from "@/lib/store/admin-auth-context";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { getWeightTierLabel, type FabricWeightOption } from "@/config/garments";
import { DEFAULT_SIZE_CHART, type SizeChartConfig } from "@/config/sizes";
import { PRESET_COLORS } from "@/lib/customizer/colors";
import siteConfig from "@/config/site";
import { AdminPageHeader, AdminButton } from "@/components/admin/AdminUI";

type SettingsTab =
  | "whatsapp"
  | "email"
  | "sms"
  | "notifications"
  | "social"
  | "general"
  | "admins";

export default function AdminSettingsPage() {
  const { isLight } = useAdminTheme();
  const { adminUser: user, refreshAdminUser } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>("whatsapp");
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  // Admin User & Security Management State
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminError, setAdminError] = useState("");
  const [adminSuccess, setAdminSuccess] = useState("");

  // Optional 2FA Self-Service State
  const [twoFaSetupData, setTwoFaSetupData] = useState<{
    secret: string;
    qrDataUrl: string;
    recoveryCodes: string[];
  } | null>(null);
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState("");
  const [twoFaDisablePassword, setTwoFaDisablePassword] = useState("");
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaCopied, setTwoFaCopied] = useState(false);

  // Master Settings State
  const [settings, setSettings] = useState({
    // General
    storeName: "DISTRICT19 STREETWEAR",
    storeTagline: "Custom & Ready Streetwear",
    supportEmail: "district19official@gmail.com",
    supportPhone: "+91 94453 77955",
    currencySymbol: "₹",
    currencyCode: "INR",
    freeShippingThreshold: 1,
    authPolicy: "hybrid" as "hybrid" | "strict",
    guestCheckout: false,
    standardShippingFee: 200,
    codAvailable: false,
    codFee: 0,
    paymentGateway: "cashfree",
    customColorSurcharge: 0,
    customizerWeights: {} as Record<string, FabricWeightOption[]>,
    customizerColors: PRESET_COLORS.map((c) => ({ name: c.name, hex: c.hex, enabled: true })),
    sizeChart: DEFAULT_SIZE_CHART as SizeChartConfig,

    // WhatsApp
    whatsappNumber: "+91 94453 77955",
    whatsappBusinessId: "WABA_98240184712",
    whatsappApiKey: "EAAQZBP29k...",
    whatsappWebhookUrl: "https://district19.in/api/webhooks/whatsapp",
    whatsappVerifyToken: "d19_secret_token_2026",
    enableWhatsAppWidget: true,
    enableWhatsAppOrderAlerts: true,
    enableWhatsAppAbandonedCart: true,
    whatsappGreeting:
      "I'm interested in your T-shirts and have an enquiry regarding an order. Could you please help me?",
    whatsappOrderTemplate:
      "Hi {{customer_name}}, your District19 order #{{order_number}} is confirmed and being hand-packed!",

    // Email / SMTP
    mailProvider: "smtp",
    smtpHost: "smtp.sendgrid.net",
    smtpPort: 587,
    smtpUser: "apikey",
    smtpPassword: "SG.d19_production_key",
    smtpSecure: true,
    mailFromName: "DISTRICT19 STREETWEAR",
    mailFromAddress: "district19official@gmail.com",
    mailReplyTo: "district19official@gmail.com",
    enableOrderConfirmationEmail: true,
    enableShippingEmail: true,
    enableWelcomeEmail: true,

    // SMS Gateway
    smsProvider: "fast2sms",
    smsApiKey: "f2s_live_auth_token_98471",
    smsSenderId: "DIST19",
    smsDltEntityId: "1701159827461928",
    smsOtpTemplateId: "1707161829471829",
    smsOrderTemplateId: "1707161829471900",
    enableSmsOtp: true,
    enableSmsOrderUpdates: true,

    // Website Notifications
    enableAnnouncementMarquee: true,
    marqueeText:
      "⚡ DISTRICT19 OVERSIZED FIT · MULTIPLE FABRIC WEIGHTS · FREE SHIPPING ACROSS INDIA STARTING AT ₹1",
    marqueeSpeed: 130,
    enableExitIntentPopup: true,
    exitIntentDiscountCode: "WELCOME10",
    enableLiveSalesToast: true,
    enableLowStockBanners: true,
    enableWebPushNotifications: false,

    // Social Media & Pixels
    instagramHandle: siteConfig.social.instagramHandle,
    instagramUrl: siteConfig.social.instagram,
    instagramAccessToken: "IGQVJXQ1dF...",
    enableInstagramFeed: true,
    facebookUrl: "",
    youtubeUrl: "https://youtube.com/@district19streetwear",
    tiktokUrl: "https://tiktok.com/@district19",
    discordUrl: "",
    twitterUrl: "https://x.com/district19in",
    metaPixelId: "984729182348123",
    googleAnalyticsId: "G-D19STREET26",
    googleTagManagerId: "GTM-D19PROD",
    tiktokPixelId: "TT-D19COMMERCE",
  });

  // Fetch live settings on mount
  useEffect(() => {
    fetch("/api/admin/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setSettings((prev) => ({ ...prev, ...data.settings }));
        }
      })
      .catch((err) => console.error("Error fetching settings:", err))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (key: string, value: any) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    setIsSaved(false);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 3000);
      } else {
        setSaveError(data.message || `Failed to persist settings (${res.status}).`);
      }
    } catch (err) {
      console.error(err);
      setSaveError("Network error persisting settings.");
    } finally {
      setIsSaving(false);
    }
  };

  const fetchAdminUsers = async () => {
    try {
      const res = await fetch("/api/admin/team");
      const data = await res.json();
      if (data.members) setAdminUsers(data.members);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (activeTab === "admins") {
      fetchAdminUsers();
    }
  }, [activeTab]);

  const handleStartOptional2FA = async () => {
    setTwoFaLoading(true);
    setAdminError("");
    setAdminSuccess("");
    try {
      const res = await fetch("/api/admin/auth/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      });
      const data = await res.json();
      if (res.ok && data.secret) {
        setTwoFaSetupData(data);
        setTwoFaVerifyCode("");
      } else {
        setAdminError(data.message || "Failed to initialize 2FA setup.");
      }
    } catch {
      setAdminError("Failed to initialize 2FA setup.");
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleConfirmOptional2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaSetupData || !twoFaVerifyCode) return;
    setTwoFaLoading(true);
    setAdminError("");
    setAdminSuccess("");
    try {
      const res = await fetch("/api/admin/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({
          code: twoFaVerifyCode,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFaSetupData(null);
        setTwoFaVerifyCode("");
        setAdminSuccess("Two-factor authentication enabled for your account.");
        await refreshAdminUser();
        fetchAdminUsers();
      } else {
        setAdminError(data.message || "Invalid 2FA verification code.");
      }
    } catch {
      setAdminError("Failed to verify 2FA code.");
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisableOptional2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaDisablePassword) {
      setAdminError("Enter your current password to disable 2FA.");
      return;
    }
    setTwoFaLoading(true);
    setAdminError("");
    setAdminSuccess("");
    try {
      const res = await fetch("/api/admin/auth/2fa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
        body: JSON.stringify({ password: twoFaDisablePassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setTwoFaDisablePassword("");
        setAdminSuccess("Two-factor authentication disabled for your account.");
        await refreshAdminUser();
        fetchAdminUsers();
      } else {
        setAdminError(data.message || "Failed to disable 2FA.");
      }
    } catch {
      setAdminError("Failed to disable 2FA.");
    } finally {
      setTwoFaLoading(false);
    }
  };

  const triggerTest = async (channel: string) => {
    setTestResult(`Testing ${channel} connection...`);
    try {
      const res = await fetch("/api/admin/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({ channel }),
      });
      const data = await res.json();
      setTestResult(
        res.ok && data.success
          ? `✅ ${data.message}`
          : `⚠️ ${data.message || `${channel} verification failed.`}`
      );
    } catch {
      setTestResult(`⚠️ Network error testing ${channel}.`);
    }
    setTimeout(() => setTestResult(null), 5000);
  };

  const WhatsAppSettingsTabIcon = ({ className }: { className?: string }) => (
    <WhatsAppIcon variant="outline" size={16} className={className} />
  );

  const tabs: { id: SettingsTab; name: string; icon: any; count?: string }[] = [
    { id: "whatsapp", name: "WhatsApp Automation", icon: WhatsAppSettingsTabIcon },
    { id: "email", name: "Email & SMTP", icon: Mail },
    { id: "sms", name: "SMS & OTP Gateways", icon: Smartphone },
    { id: "notifications", name: "Website Notifications", icon: Bell },
    { id: "social", name: "Instagram & Pixels", icon: Instagram },
    { id: "general", name: "General & Delivery", icon: Sliders },
    { id: "admins", name: "Admin Credentials & Users", icon: KeyRound },
  ];

  if (loading) {
    return (
      <div className="py-32 flex flex-col items-center justify-center gap-3 text-sm text-[var(--admin-text-muted)]">
        <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
        <span>Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full animate-fade-in pb-16">
      <AdminPageHeader
        title="Settings"
        subtitle="Manage WhatsApp, email, SMS, storefront notifications, social links, delivery defaults, and admin accounts."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {saveError && (
              <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                {saveError}
              </span>
            )}
            {isSaved && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                <Check className="w-4 h-4" /> Saved
              </span>
            )}
            <AdminButton onClick={handleSave} isLoading={isSaving}>
              Save all changes
            </AdminButton>
          </div>
        }
      />

      {/* Test Result Toast Banner */}
      {testResult && (
        <div
          className="p-3 text-xs font-medium rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-between"
        >
          <span>{testResult}</span>
          <span className="text-[11px] font-semibold">Live test</span>
        </div>
      )}

      {/* Tabs Navigation Bar */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--admin-border)] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium transition-colors rounded-lg border ${
                isActive
                  ? "bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] border-transparent font-semibold"
                  : "bg-[var(--admin-surface)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)] border-[var(--admin-border)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.name}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: WhatsApp Configuration */}
      {activeTab === "whatsapp" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 border-[var(--admin-border)]`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-500 font-bold">
                  ● META WHATSAPP BUSINESS API
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
                >
                  WhatsApp Live Chat & Order Alerts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("WhatsApp")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-xs font-semibold rounded-[8px] h-11 px-4 transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>Test WhatsApp Ping</span>
              </button>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Floating Chat Widget
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableWhatsAppWidget}
                  onChange={(e) => handleChange("enableWhatsAppWidget", e.target.checked)}
                  className="w-4 h-4 text-emerald-500 accent-emerald-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Order Dispatch Alerts
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableWhatsAppOrderAlerts}
                  onChange={(e) => handleChange("enableWhatsAppOrderAlerts", e.target.checked)}
                  className="w-4 h-4 text-emerald-500 accent-emerald-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Abandoned Cart Recovery
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableWhatsAppAbandonedCart}
                  onChange={(e) =>
                    handleChange("enableWhatsAppAbandonedCart", e.target.checked)
                  }
                  className="w-4 h-4 text-emerald-500 accent-emerald-500 cursor-pointer"
                />
              </label>
            </div>

            {/* Credentials Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="WhatsApp Support Number (E.164 with Country Code)"
                value={settings.whatsappNumber}
                onChange={(e) => handleChange("whatsappNumber", e.target.value)}
                placeholder="+919445377955"
              />
              <Input
                label="WhatsApp Business Account ID (WABA ID)"
                value={settings.whatsappBusinessId}
                onChange={(e) => handleChange("whatsappBusinessId", e.target.value)}
                placeholder="WABA_98240184712"
              />
              <Input
                label="Meta Cloud API Permanent Access Token"
                type="password"
                value={settings.whatsappApiKey}
                onChange={(e) => handleChange("whatsappApiKey", e.target.value)}
                placeholder="EAAQZ..."
              />
              <Input
                label="Webhook Verification Secret Token"
                value={settings.whatsappVerifyToken}
                onChange={(e) => handleChange("whatsappVerifyToken", e.target.value)}
                placeholder="d19_secret_token"
              />
            </div>

            {/* Webhook Endpoint Display */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Inbound Webhook Callback URL (Paste in Meta Developer Console)
              </label>
              <input
                readOnly
                value={settings.whatsappWebhookUrl}
                className="w-full h-11 px-3.5 text-sm border rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text-muted)]"
              />
            </div>

            {/* Message Templates */}
            <div className="space-y-3 pt-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Default Customer Pre-filled Greeting
                </label>
                <textarea
                  rows={2}
                  value={settings.whatsappGreeting}
                  onChange={(e) => handleChange("whatsappGreeting", e.target.value)}
                  className={`w-full p-3 text-xs font-mono border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Automated Order Confirmation Broadcast Template
                </label>
                <textarea
                  rows={2}
                  value={settings.whatsappOrderTemplate}
                  onChange={(e) => handleChange("whatsappOrderTemplate", e.target.value)}
                  className={`w-full p-3 text-xs font-mono border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
                />
                <span className="text-[10px] font-mono text-neutral-500">
                  Variables: `{"{{customer_name}}"}` · `{"{{order_number}}"}` · `{"{{order_total}}"}` · `{"{{tracking_url}}"}`
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Mail & SMTP Configuration */}
      {activeTab === "email" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 border-[var(--admin-border)]`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-500 font-bold">
                  ● TRANSACTIONAL EMAIL DISPATCH
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
                >
                  SMTP & Email Gateway Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("SMTP Email")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-xs font-semibold rounded-[8px] h-11 px-4 transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>Send Test Email</span>
              </button>
            </div>

            {/* Provider Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Email Dispatch Service Provider
              </label>
              <select
                value={settings.mailProvider}
                onChange={(e) => handleChange("mailProvider", e.target.value)}
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
              >
                <option value="smtp">CUSTOM SMTP SERVER (SENDGRID / POSTMARK / HOSTINGER / GMAIL)</option>
                <option value="resend">RESEND API (MODERN DEVELOPER EMAIL)</option>
                <option value="sendgrid">TWILIO SENDGRID API</option>
                <option value="ses">AMAZON SIMPLE EMAIL SERVICE (AWS SES)</option>
              </select>
            </div>

            {/* SMTP Host & Port */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input
                  label="SMTP Server Hostname"
                  value={settings.smtpHost}
                  onChange={(e) => handleChange("smtpHost", e.target.value)}
                  placeholder="smtp.sendgrid.net"
                />
              </div>
              <Input
                label="Port (587 TLS / 465 SSL)"
                type="number"
                value={String(settings.smtpPort)}
                onChange={(e) => handleChange("smtpPort", Number(e.target.value))}
                placeholder="587"
              />
            </div>

            {/* SMTP User & Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="SMTP Username / API Key Identifier"
                value={settings.smtpUser}
                onChange={(e) => handleChange("smtpUser", e.target.value)}
                placeholder="apikey"
              />
              <Input
                label="SMTP Password / Secret Key"
                type="password"
                value={settings.smtpPassword}
                onChange={(e) => handleChange("smtpPassword", e.target.value)}
                placeholder="••••••••••••••••"
              />
            </div>

            {/* From & Reply Headers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Sender Display Name"
                value={settings.mailFromName}
                onChange={(e) => handleChange("mailFromName", e.target.value)}
                placeholder="DISTRICT19 STREETWEAR"
              />
              <Input
                label="From Dispatch Email Address"
                value={settings.mailFromAddress}
                onChange={(e) => handleChange("mailFromAddress", e.target.value)}
                placeholder="district19official@gmail.com"
              />
              <Input
                label="Reply-To Support Email Address"
                value={settings.mailReplyTo}
                onChange={(e) => handleChange("mailReplyTo", e.target.value)}
                placeholder="district19official@gmail.com"
              />
            </div>

            {/* Event Triggers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">Order Placed Receipt</span>
                <input
                  type="checkbox"
                  checked={settings.enableOrderConfirmationEmail}
                  onChange={(e) =>
                    handleChange("enableOrderConfirmationEmail", e.target.checked)
                  }
                  className="w-4 h-4 text-blue-500 accent-blue-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">AWB Tracking Email</span>
                <input
                  type="checkbox"
                  checked={settings.enableShippingEmail}
                  onChange={(e) => handleChange("enableShippingEmail", e.target.checked)}
                  className="w-4 h-4 text-blue-500 accent-blue-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">VIP Member Welcome</span>
                <input
                  type="checkbox"
                  checked={settings.enableWelcomeEmail}
                  onChange={(e) => handleChange("enableWelcomeEmail", e.target.checked)}
                  className="w-4 h-4 text-blue-500 accent-blue-500 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: SMS Gateway Configuration */}
      {activeTab === "sms" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 border-[var(--admin-border)]`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-purple-500 font-bold">
                  ● INDIA TELECOM DLT COMPLIANT
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
                >
                  SMS Gateway & OTP Authentication
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("SMS OTP")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-xs font-semibold rounded-[8px] h-11 px-4 transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>Test OTP SMS</span>
              </button>
            </div>

            {/* Provider Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                SMS Provider Platform
              </label>
              <select
                value={settings.smsProvider}
                onChange={(e) => handleChange("smsProvider", e.target.value)}
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
              >
                <option value="fast2sms">FAST2SMS INDIA (QUICK OTP & TRANSACTIONAL ROUTE)</option>
                <option value="msg91">MSG91 ENTERPRISE DLT GATEWAY</option>
                <option value="twilio">TWILIO SMS (GLOBAL & INDIA INTENT)</option>
                <option value="gupshup">GUPSHUP ENTERPRISE SMS</option>
              </select>
            </div>

            {/* API Key & Sender ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="SMS API Auth Token / Secret Key"
                type="password"
                value={settings.smsApiKey}
                onChange={(e) => handleChange("smsApiKey", e.target.value)}
                placeholder="f2s_live_auth_token"
              />
              <Input
                label="DLT Registered Sender ID (6-Alpha Header)"
                value={settings.smsSenderId}
                onChange={(e) => handleChange("smsSenderId", e.target.value)}
                placeholder="DIST19"
              />
            </div>

            {/* DLT Telecom Registration IDs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Principal Entity DLT ID"
                value={settings.smsDltEntityId}
                onChange={(e) => handleChange("smsDltEntityId", e.target.value)}
                placeholder="1701159827461928"
              />
              <Input
                label="OTP Template DLT ID"
                value={settings.smsOtpTemplateId}
                onChange={(e) => handleChange("smsOtpTemplateId", e.target.value)}
                placeholder="1707161829471829"
              />
              <Input
                label="Dispatch Template DLT ID"
                value={settings.smsOrderTemplateId}
                onChange={(e) => handleChange("smsOrderTemplateId", e.target.value)}
                placeholder="1707161829471900"
              />
            </div>

            {/* Triggers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Login & Checkout Phone OTP
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableSmsOtp}
                  onChange={(e) => handleChange("enableSmsOtp", e.target.checked)}
                  className="w-4 h-4 text-purple-500 accent-purple-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Order Dispatch SMS Tracking Link
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableSmsOrderUpdates}
                  onChange={(e) => handleChange("enableSmsOrderUpdates", e.target.checked)}
                  className="w-4 h-4 text-purple-500 accent-purple-500 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Website Notifications & Urgency Banners */}
      {activeTab === "notifications" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`border-b pb-4 border-[var(--admin-border)]`}
            >
              <span className="text-[10px] font-mono uppercase text-amber-500 font-bold">
                ● ONSITE CONVERSION & ANNOUNCEMENTS
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
              >
                Top Marquee, Exit-Intent & Drop Popups
              </h3>
            </div>

            {/* Announcement Marquee */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Continuous Announcement Marquee Ticker
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <span className="text-[11px] font-mono font-bold uppercase text-amber-500">
                    {settings.enableAnnouncementMarquee ? "ENABLED" : "PAUSED"}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.enableAnnouncementMarquee}
                    onChange={(e) =>
                      handleChange("enableAnnouncementMarquee", e.target.checked)
                    }
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </label>
              </div>

              <textarea
                rows={2}
                value={settings.marqueeText}
                onChange={(e) => handleChange("marqueeText", e.target.value)}
                className={`w-full p-3 text-xs font-mono border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <Input
                  label="Marquee Animation Cycle Duration (Seconds - Recommended 130s for slow smooth reading)"
                  type="number"
                  value={String(settings.marqueeSpeed)}
                  onChange={(e) => handleChange("marqueeSpeed", Number(e.target.value))}
                />
                <Input
                  label="Exit Intent Promo Code"
                  value={settings.exitIntentDiscountCode}
                  onChange={(e) => handleChange("exitIntentDiscountCode", e.target.value)}
                />
              </div>
            </div>

            {/* Growth & Social Proof Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Exit-Intent 10% Modal
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableExitIntentPopup}
                  onChange={(e) => handleChange("enableExitIntentPopup", e.target.checked)}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Live Recent Purchase Toasts
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableLiveSalesToast}
                  onChange={(e) => handleChange("enableLiveSalesToast", e.target.checked)}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>

              <label
                className={`flex items-center justify-between p-3.5 border rounded-[8px] cursor-pointer rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)]`}
              >
                <span className="text-xs font-mono font-bold uppercase">
                  Low Stock Urgency Badges
                </span>
                <input
                  type="checkbox"
                  checked={settings.enableLowStockBanners}
                  onChange={(e) => handleChange("enableLowStockBanners", e.target.checked)}
                  className="w-4 h-4 accent-amber-500 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Instagram & Social Media Integrations */}
      {activeTab === "social" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`border-b pb-4 border-[var(--admin-border)]`}
            >
              <span className="text-[10px] font-mono uppercase text-pink-500 font-bold">
                ● SOCIAL CHANNELS & MARKETING PIXELS
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
              >
                Instagram Graph API, Video Feeds & Ad Pixels
              </h3>
            </div>

            {/* Instagram Section */}
            <div className="space-y-4">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-pink-500 flex items-center gap-1.5">
                <Instagram className="w-4 h-4" /> Instagram Shoppable Feed & Profile
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Instagram Official Handle"
                  value={settings.instagramHandle}
                  onChange={(e) => handleChange("instagramHandle", e.target.value)}
                  placeholder={siteConfig.social.instagramHandle}
                />
                <Input
                  label="Instagram Profile URL"
                  value={settings.instagramUrl}
                  onChange={(e) => handleChange("instagramUrl", e.target.value)}
                  placeholder={siteConfig.social.instagram}
                />
              </div>

              <Input
                label="Instagram Basic Display / Graph API User Access Token (For live auto-updating grid)"
                type="password"
                value={settings.instagramAccessToken}
                onChange={(e) => handleChange("instagramAccessToken", e.target.value)}
                placeholder="IGQVJXQ1dF..."
              />
            </div>

            {/* Other Social Profiles */}
            <div className="space-y-4 pt-3 border-t border-[#222]">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-400">
                Other Streetwear Community & Channel Links
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="YouTube Official Channel URL"
                  value={settings.youtubeUrl}
                  onChange={(e) => handleChange("youtubeUrl", e.target.value)}
                  placeholder="https://youtube.com/@district19streetwear"
                />
                <Input
                  label="TikTok / Shorts URL"
                  value={settings.tiktokUrl}
                  onChange={(e) => handleChange("tiktokUrl", e.target.value)}
                  placeholder="https://tiktok.com/@district19"
                />
                <Input
                  label="X / Twitter Community URL"
                  value={settings.twitterUrl}
                  onChange={(e) => handleChange("twitterUrl", e.target.value)}
                  placeholder="https://x.com/district19in"
                />
              </div>
            </div>

            {/* Ad & Analytics Tracking Pixels */}
            <div className="space-y-4 pt-3 border-t border-[#222]">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-500">
                Marketing Pixels & Conversion Telemetry
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Meta / Facebook Pixel ID"
                  value={settings.metaPixelId}
                  onChange={(e) => handleChange("metaPixelId", e.target.value)}
                  placeholder="984729182348123"
                />
                <Input
                  label="Google Analytics 4 Measurement ID"
                  value={settings.googleAnalyticsId}
                  onChange={(e) => handleChange("googleAnalyticsId", e.target.value)}
                  placeholder="G-D19STREET26"
                />
                <Input
                  label="Google Tag Manager (GTM Container ID)"
                  value={settings.googleTagManagerId}
                  onChange={(e) => handleChange("googleTagManagerId", e.target.value)}
                  placeholder="GTM-D19PROD"
                />
                <Input
                  label="TikTok Pixel ID"
                  value={settings.tiktokPixelId}
                  onChange={(e) => handleChange("tiktokPixelId", e.target.value)}
                  placeholder="TT-D19COMMERCE"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: General & Delivery Rules */}
      {activeTab === "general" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div
              className={`border-b pb-4 border-[var(--admin-border)]`}
            >
              <span className="text-[10px] font-mono uppercase text-amber-500 font-bold">
                ● BRAND IDENTIFIERS & LOGISTICS POLICIES
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 text-[var(--admin-text)]`}
              >
                Store Identity & Shipping Rates
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Store Brand Name"
                value={settings.storeName}
                onChange={(e) => handleChange("storeName", e.target.value)}
              />
              <Input
                label="Brand Tagline / Descriptor"
                value={settings.storeTagline}
                onChange={(e) => handleChange("storeTagline", e.target.value)}
              />
              <Input
                label="Primary Currency Symbol"
                value={settings.currencySymbol}
                onChange={(e) => handleChange("currencySymbol", e.target.value)}
              />
              <Input
                label="Currency ISO Code"
                value={settings.currencyCode}
                onChange={(e) => handleChange("currencyCode", e.target.value)}
              />
            </div>

            {/* Shipping Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <Input
                label="Free Shipping Order Threshold (INR)"
                type="number"
                value={String(settings.freeShippingThreshold)}
                onChange={(e) =>
                  handleChange("freeShippingThreshold", Number(e.target.value))
                }
              />
              <Input
                label="Standard Flat Shipping Fee (INR)"
                type="number"
                value={String(settings.standardShippingFee)}
                onChange={(e) =>
                  handleChange("standardShippingFee", Number(e.target.value))
                }
              />
            </div>

            {/* Payment Gateway Provider */}
            <div className="space-y-1.5 pt-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                Primary Payment Processor
              </label>
              <select
                value={settings.paymentGateway === "mock" ? "mock" : "cashfree"}
                onChange={(e) => handleChange("paymentGateway", e.target.value)}
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
              >
                <option value="cashfree">CASHFREE PAYMENTS (UPI / CARDS / NETBANKING)</option>
                <option value="mock">MOCK GATEWAY / LOCAL DEMO SIMULATOR</option>
              </select>
            </div>
          </div>

          {/* Customer Access Policy Card */}
          <div
            className={`p-6 border space-y-4 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div className="border-b border-[#222] pb-3">
              <h3 className={`text-sm font-bold uppercase tracking-wider text-[var(--admin-text)]`}>
                Customer Access Policy
              </h3>
              <p className="text-xs font-mono text-neutral-400 mt-1">
                Control login gating across cart, wishlist, and checkout.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Auth Policy (AUTH_POLICY)
                </label>
                <select
                  value={settings.authPolicy}
                  onChange={(e) => handleChange("authPolicy", e.target.value)}
                  className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
                >
                  <option value="hybrid">HYBRID (Guest Cart · Login for Wishlist & Checkout)</option>
                  <option value="strict">STRICT (Login required for Cart, Wishlist & Checkout)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Guest Checkout (GUEST_CHECKOUT)
                </label>
                <select
                  value={String(settings.guestCheckout)}
                  onChange={(e) => handleChange("guestCheckout", e.target.value === "true")}
                  className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none rounded-[8px] bg-[var(--admin-surface-2)] border-[var(--admin-border)] text-[var(--admin-text)]`}
                >
                  <option value="false">DISABLED (Account login required)</option>
                  <option value="true">ENABLED (Allow Phone OTP Guest Checkout)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Custom Studio Fabric Weights & Colour Surcharge Card */}
          <div
            className={`p-6 border space-y-4 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div className="border-b border-[#222] pb-3">
              <h3 className={`text-sm font-bold uppercase tracking-wider text-[var(--admin-text)]`}>
                Custom Studio — Fabric Weights &amp; Custom Colour Surcharge
              </h3>
              <p className="text-xs font-mono text-neutral-400 mt-1">
                Configure custom colour surcharge (INR, 0 = none) and per-garment GSM weight options synced to Studio &amp; server pricing.
              </p>
            </div>

            <div className="max-w-xs">
              <Input
                label="Custom Colour Surcharge (INR)"
                type="number"
                value={String(settings.customColorSurcharge ?? 0)}
                onChange={(e) => handleChange("customColorSurcharge", Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            {Object.entries(settings.customizerWeights || {}).map(([slug, list]) => (
              <div key={slug} className="p-3.5 border border-[#222] bg-[#121212] rounded space-y-2">
                <div className="text-xs font-mono font-bold uppercase text-amber-400">{slug}</div>
                <div className="space-y-2">
                  {(Array.isArray(list) ? list : []).map((w: any, idx: number) => {
                    const isDefault = Boolean(w.isDefault);
                    const enabled = typeof w.enabled === "boolean" ? w.enabled : w.available !== false;
                    const priceDelta = Number(w.priceDelta ?? w.priceDiff ?? 0);
                    const tier = getWeightTierLabel(w.gsm, slug);
                    return (
                      <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center text-xs font-mono">
                        <div className="flex items-center gap-2">
                          <span className="p-2 bg-[#161616] border border-[#2a2a2a] text-white min-w-[84px]">
                            {w.gsm} GSM
                          </span>
                          {isDefault && (
                            <span className="px-1.5 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-800 text-[9px] font-bold uppercase">
                              DEFAULT
                            </span>
                          )}
                        </div>
                        <input
                          type="number"
                          value={isDefault ? 0 : priceDelta}
                          disabled={isDefault}
                          aria-label={`${slug} ${w.gsm} GSM priceDelta INR`}
                          onChange={(e) => {
                            const next = { ...(settings.customizerWeights || {}) };
                            const arr = [...(next[slug] || [])];
                            const val = Math.round(Number(e.target.value) || 0);
                            arr[idx] = { ...arr[idx], priceDelta: val };
                            next[slug] = arr;
                            handleChange("customizerWeights", next);
                          }}
                          className="p-2 bg-[#161616] border border-[#2a2a2a] text-white disabled:opacity-50"
                        />
                        <label className="inline-flex items-center gap-2 text-neutral-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isDefault ? true : enabled}
                            disabled={isDefault}
                            onChange={(e) => {
                              const next = { ...(settings.customizerWeights || {}) };
                              const arr = [...(next[slug] || [])];
                              arr[idx] = { ...arr[idx], enabled: e.target.checked };
                              next[slug] = arr;
                              handleChange("customizerWeights", next);
                            }}
                            className="accent-amber-400"
                          />
                          <span>Enabled</span>
                        </label>
                        <span className="text-[11px] text-neutral-400 truncate">{tier}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Custom Studio — Preset Blank Colours Card */}
          <div className="p-6 border space-y-4 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--admin-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--admin-text)] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-amber-500" />
                  <span>Custom Studio — Preset Blank Colours</span>
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                  Manage the swatch colours available in Custom Studio Step 02 (Colour). Disabled colours are hidden from the studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleChange("customizerColors", [
                    ...(settings.customizerColors || []),
                    { name: "New Shade", hex: "#1F2937", enabled: true },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] text-xs font-bold self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" /> Add Colour
              </button>
            </div>

            <div className="space-y-2.5">
              {(settings.customizerColors || []).map((col, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-[auto_1fr_140px_auto_auto] gap-2.5 items-center p-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)]"
                >
                  <input
                    type="color"
                    value={col.hex || "#111111"}
                    aria-label={`Color swatch picker ${col.name}`}
                    onChange={(e) => {
                      const next = [...(settings.customizerColors || [])];
                      next[idx] = { ...next[idx], hex: e.target.value.toUpperCase() };
                      handleChange("customizerColors", next);
                    }}
                    className="w-9 h-9 rounded-md border border-[var(--admin-border)] bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={col.name}
                    placeholder="Colour name"
                    aria-label="Colour name"
                    onChange={(e) => {
                      const next = [...(settings.customizerColors || [])];
                      next[idx] = { ...next[idx], name: e.target.value };
                      handleChange("customizerColors", next);
                    }}
                    className="h-9 px-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs text-[var(--admin-text)]"
                  />
                  <input
                    type="text"
                    value={col.hex}
                    placeholder="#111111"
                    aria-label="Colour hex code"
                    onChange={(e) => {
                      const next = [...(settings.customizerColors || [])];
                      next[idx] = { ...next[idx], hex: e.target.value };
                      handleChange("customizerColors", next);
                    }}
                    className="h-9 px-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs font-mono text-[var(--admin-text)]"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--admin-text)] cursor-pointer px-1">
                    <input
                      type="checkbox"
                      checked={col.enabled !== false}
                      onChange={(e) => {
                        const next = [...(settings.customizerColors || [])];
                        next[idx] = { ...next[idx], enabled: e.target.checked };
                        handleChange("customizerColors", next);
                      }}
                      className="accent-amber-400"
                    />
                    <span>Enabled</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (settings.customizerColors || []).filter((_, i) => i !== idx);
                      handleChange("customizerColors", next);
                    }}
                    aria-label={`Remove ${col.name}`}
                    className="p-2 rounded-lg border border-[var(--admin-border)] text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Storefront Size Chart Designer Card */}
          <div className="p-6 border space-y-4 transition-colors rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--admin-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--admin-text)] flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-amber-500" />
                  <span>Storefront Size Chart Designer</span>
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                  Customize size measurements (inches) and the Regular Fit vs Oversized Fit guide shown across Product &amp; Size Guide modals.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const currentChart = settings.sizeChart || DEFAULT_SIZE_CHART;
                  handleChange("sizeChart", {
                    ...currentChart,
                    rows: [
                      ...(currentChart.rows || []),
                      { size: "4XL", chestIn: 52, frontLengthIn: 33, acrossShoulderIn: 24.5 },
                    ],
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] text-xs font-bold self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" /> Add Size Row
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Size Chart Heading"
                value={settings.sizeChart?.title ?? DEFAULT_SIZE_CHART.title}
                onChange={(e) =>
                  handleChange("sizeChart", {
                    ...(settings.sizeChart || DEFAULT_SIZE_CHART),
                    title: e.target.value,
                  })
                }
              />
              <Input
                label="Subtitle"
                value={settings.sizeChart?.subtitle ?? DEFAULT_SIZE_CHART.subtitle}
                onChange={(e) =>
                  handleChange("sizeChart", {
                    ...(settings.sizeChart || DEFAULT_SIZE_CHART),
                    subtitle: e.target.value,
                  })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Left Comparison Label"
                value={settings.sizeChart?.regularFitLabel ?? "REGULAR FIT"}
                onChange={(e) =>
                  handleChange("sizeChart", {
                    ...(settings.sizeChart || DEFAULT_SIZE_CHART),
                    regularFitLabel: e.target.value,
                  })
                }
              />
              <Input
                label="Right Comparison Label"
                value={settings.sizeChart?.oversizedFitLabel ?? "OVERSIZED FIT"}
                onChange={(e) =>
                  handleChange("sizeChart", {
                    ...(settings.sizeChart || DEFAULT_SIZE_CHART),
                    oversizedFitLabel: e.target.value,
                  })
                }
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--admin-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.sizeChart?.showFitComparison !== false}
                onChange={(e) =>
                  handleChange("sizeChart", {
                    ...(settings.sizeChart || DEFAULT_SIZE_CHART),
                    showFitComparison: e.target.checked,
                  })
                }
                className="accent-amber-400"
              />
              <span>Show Regular Fit v/s Oversized Fit comparison diagram in modal</span>
            </label>

            <div className="overflow-x-auto rounded-lg border border-[var(--admin-border)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--admin-surface-2)] text-[var(--admin-text)] border-b border-[var(--admin-border)]">
                  <tr>
                    <th className="p-2.5">Size</th>
                    <th className="p-2.5">Length (in)</th>
                    <th className="p-2.5">Chest (in)</th>
                    <th className="p-2.5">Shoulder (in)</th>
                    <th className="p-2.5 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)]">
                  {(settings.sizeChart?.rows || DEFAULT_SIZE_CHART.rows).map((row, idx) => (
                    <tr key={idx}>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.size}
                          onChange={(e) => {
                            const chart = settings.sizeChart || DEFAULT_SIZE_CHART;
                            const rows = [...chart.rows];
                            rows[idx] = { ...rows[idx], size: e.target.value };
                            handleChange("sizeChart", { ...chart, rows });
                          }}
                          className="w-20 h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs font-bold text-[var(--admin-text)]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.1"
                          value={row.frontLengthIn ?? ""}
                          placeholder="—"
                          onChange={(e) => {
                            const chart = settings.sizeChart || DEFAULT_SIZE_CHART;
                            const rows = [...chart.rows];
                            rows[idx] = {
                              ...rows[idx],
                              frontLengthIn: e.target.value === "" ? null : Number(e.target.value),
                            };
                            handleChange("sizeChart", { ...chart, rows });
                          }}
                          className="w-24 h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs text-[var(--admin-text)]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.1"
                          value={row.chestIn ?? ""}
                          placeholder="—"
                          onChange={(e) => {
                            const chart = settings.sizeChart || DEFAULT_SIZE_CHART;
                            const rows = [...chart.rows];
                            rows[idx] = {
                              ...rows[idx],
                              chestIn: e.target.value === "" ? null : Number(e.target.value),
                            };
                            handleChange("sizeChart", { ...chart, rows });
                          }}
                          className="w-24 h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs text-[var(--admin-text)]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          step="0.1"
                          value={row.acrossShoulderIn ?? ""}
                          placeholder="—"
                          onChange={(e) => {
                            const chart = settings.sizeChart || DEFAULT_SIZE_CHART;
                            const rows = [...chart.rows];
                            rows[idx] = {
                              ...rows[idx],
                              acrossShoulderIn: e.target.value === "" ? null : Number(e.target.value),
                            };
                            handleChange("sizeChart", { ...chart, rows });
                          }}
                          className="w-24 h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-xs text-[var(--admin-text)]"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const chart = settings.sizeChart || DEFAULT_SIZE_CHART;
                            const rows = chart.rows.filter((_, i) => i !== idx);
                            handleChange("sizeChart", { ...chart, rows });
                          }}
                          aria-label={`Remove size row ${row.size}`}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 7. ADMIN CREDENTIALS & SECURITY TAB */}
      {activeTab === "admins" && (
        <div className="space-y-6 animate-fade-in">
          {/* Active Credentials Card */}
          {/* Security Policy Note (never expose credentials in UI) */}
          <div
            className={`p-6 border space-y-3 rounded-[8px] ${isLight ? "bg-amber-500/5 border-amber-500/20" : "bg-[#14120B] border-amber-500/30"
              }`}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Administrator Access &amp; Credential Hygiene
              </h3>
            </div>
            <p className="text-xs text-neutral-400 font-mono leading-relaxed">
              Administrator accounts sign in strictly with email and password via the protected Admin portal. Rotate passwords regularly using the Password Update control below and manage initial bootstrap credentials via environment variables.
            </p>
          </div>

          {/* Optional Two-Factor Authentication Card */}
          <div
            className={`p-6 border space-y-4 rounded-[8px] rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4" style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-amber-500" />
                  <h3 className={`text-sm font-bold uppercase tracking-wider text-[var(--admin-text)]`}>
                    Two-Factor Authentication (Optional)
                  </h3>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border ${
                      user?.twoFactorEnabled
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        : "bg-neutral-500/10 border-neutral-600/30 text-neutral-400"
                    }`}
                  >
                    {user?.twoFactorEnabled ? "Enabled" : "Not Enabled"}
                  </span>
                </div>
                <p className={`text-xs font-mono text-[var(--admin-text-muted)]`}>
                  2FA is optional. Enable an authenticator app (Google Authenticator, 1Password, Authy) if you want an extra verification step on login.
                </p>
              </div>
              {!user?.twoFactorEnabled && !twoFaSetupData && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleStartOptional2FA}
                  isLoading={twoFaLoading}
                  className="text-xs font-mono font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-black whitespace-nowrap"
                >
                  Enable Optional 2FA
                </Button>
              )}
            </div>

            {!user?.twoFactorEnabled && twoFaSetupData && (
              <form onSubmit={handleConfirmOptional2FA} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  <div className="flex flex-col items-center justify-center p-4 bg-white rounded border border-[#333]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={twoFaSetupData.qrDataUrl}
                      alt="District19 2FA QR Code"
                      width={180}
                      height={180}
                      className="rounded"
                    />
                  </div>
                  <div className="space-y-3 text-xs font-mono">
                    <div>
                      <label className="text-[10px] uppercase text-neutral-400 block mb-1">
                        Manual Setup Secret
                      </label>
                      <div className="flex items-center gap-2 bg-[#141414] border border-[#2c2c2c] p-2 rounded">
                        <span className="flex-1 font-bold text-amber-400 select-all truncate">
                          {twoFaSetupData.secret}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(twoFaSetupData.secret);
                            setTwoFaCopied(true);
                            setTimeout(() => setTwoFaCopied(false), 2000);
                          }}
                          className="p-1 text-neutral-400 hover:text-white"
                          title="Copy secret"
                        >
                          {twoFaCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-neutral-400 block mb-1">
                        Backup Recovery Codes
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#121212] border border-[#222] text-[10px] text-neutral-300">
                        {twoFaSetupData.recoveryCodes.map((code) => (
                          <div key={code} className="p-1 bg-[#1a1a1a] text-center font-bold">
                            {code}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 items-end">
                  <div className="flex-1 w-full">
                    <Input
                      label="6-Digit Verification Code"
                      placeholder="123456"
                      maxLength={6}
                      value={twoFaVerifyCode}
                      onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/[^0-9]/g, ""))}
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={twoFaLoading}
                      className="text-xs font-mono font-bold uppercase bg-amber-500 hover:bg-amber-400 text-black"
                    >
                      Verify &amp; Enable 2FA
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      onClick={() => setTwoFaSetupData(null)}
                      className="text-xs font-mono uppercase"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {user?.twoFactorEnabled && (
              <form onSubmit={handleDisableOptional2FA} className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <Input
                    label="Confirm Password to Disable 2FA"
                    type="password"
                    placeholder="Enter current password"
                    value={twoFaDisablePassword}
                    onChange={(e) => setTwoFaDisablePassword(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  size="md"
                  isLoading={twoFaLoading}
                  className="text-xs font-mono font-bold uppercase border-red-800 text-red-400 hover:bg-red-950/50"
                >
                  Disable 2FA
                </Button>
              </form>
            )}
          </div>

          {/* Alert feedback */}
          {adminError && (
            <div className="p-3 bg-red-950/70 border border-red-800 text-red-400 text-xs font-mono">
              ⚠️ {adminError}
            </div>
          )}
          {adminSuccess && (
            <div className="p-3 bg-emerald-950/70 border border-emerald-800 text-emerald-400 text-xs font-mono">
              ✅ {adminSuccess}
            </div>
          )}

          {/* Team Management Link Card */}
          <div
            className={`p-6 border space-y-4 rounded-[12px] bg-[var(--admin-surface)] border-[var(--admin-border)]`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className={`text-base font-bold uppercase tracking-tight text-[var(--admin-text)]`}>
                  Team &amp; Role Management ({adminUsers.length})
                </h3>
                <p className={`text-xs font-mono text-[var(--admin-text-muted)]`}>
                  Manage Admin and Manager accounts, send invites, change roles, suspend, or reset passwords on the dedicated Team page.
                </p>
              </div>
              <Link
                href="/admin/team"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-xs font-bold uppercase tracking-wider"
              >
                <UserPlus className="w-4 h-4" />
                Open Team Page
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
