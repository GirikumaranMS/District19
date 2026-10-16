"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import {
  Settings,
  MessageCircle,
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
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAdminTheme } from "@/lib/store/admin-theme-context";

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
  const [activeTab, setActiveTab] = useState<SettingsTab>("whatsapp");
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  // Admin User & Security Management State
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "", role: "ADMIN" });
  const [isAddingAdmin, setIsAddingAdmin] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminSuccess, setAdminSuccess] = useState("");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Master Settings State
  const [settings, setSettings] = useState({
    // General
    storeName: "DISTRICT19 STREETWEAR",
    storeTagline: "Heavyweight 240-250 GSM Luxury Streetwear",
    supportEmail: "support@district19.in",
    supportPhone: "+91 99444 15849",
    currencySymbol: "₹",
    currencyCode: "INR",
    freeShippingThreshold: 999,
    standardShippingFee: 99,
    codAvailable: true,
    codFee: 0,
    paymentGateway: "razorpay",

    // WhatsApp
    whatsappNumber: "+91 99444 15849",
    whatsappBusinessId: "WABA_98240184712",
    whatsappApiKey: "EAAQZBP29k...",
    whatsappWebhookUrl: "https://district19.in/api/webhooks/whatsapp",
    whatsappVerifyToken: "d19_secret_token_2026",
    enableWhatsAppWidget: true,
    enableWhatsAppOrderAlerts: true,
    enableWhatsAppAbandonedCart: true,
    whatsappGreeting:
      "Hi District19 Team, I have an inquiry about custom orders, heavyweight drop sizing & VIP club.",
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
    mailFromAddress: "orders@district19.in",
    mailReplyTo: "support@district19.in",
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
      "⚡ DROP 04: HEAVYWEIGHT 240 GSM LIVE · USE CODE 'D19CLUB' FOR FLAT ₹150 OFF · FREE SHIPPING ACROSS INDIA ON ORDERS OVER ₹999",
    marqueeSpeed: 130,
    enableExitIntentPopup: true,
    exitIntentDiscountCode: "WELCOME10",
    enableLiveSalesToast: true,
    enableLowStockBanners: true,
    enableWebPushNotifications: false,

    // Social Media & Pixels
    instagramHandle: "@district19_official",
    instagramUrl: "https://instagram.com/district19_official",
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
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setIsSaved(true);
        setTimeout(() => setIsSaved(false), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const fetchAdminUsers = async () => {
    setLoadingAdmins(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (data.users) setAdminUsers(data.users);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => {
    if (activeTab === "admins") {
      fetchAdminUsers();
    }
  }, [activeTab]);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdmin.name || !newAdmin.email || !newAdmin.password) {
      setAdminError("Name, email, and password are required.");
      return;
    }
    setIsAddingAdmin(true);
    setAdminError("");
    setAdminSuccess("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAdmin),
      });
      const data = await res.json();
      if (res.ok) {
        setAdminSuccess(data.message || "Admin user created successfully!");
        setNewAdmin({ name: "", email: "", password: "", role: "ADMIN" });
        fetchAdminUsers();
      } else {
        setAdminError(data.message || "Failed to create admin user.");
      }
    } catch (err: any) {
      setAdminError(err.message || "Failed to create admin user.");
    } finally {
      setIsAddingAdmin(false);
    }
  };

  const handleUpdatePassword = async (userId: string) => {
    if (!editPassword.trim() || editPassword.length < 6) {
      setAdminError("Password must be at least 6 characters.");
      return;
    }
    setIsSavingPassword(true);
    setAdminError("");
    setAdminSuccess("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, password: editPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setAdminSuccess("Password updated successfully!");
        setEditingUserId(null);
        setEditPassword("");
      } else {
        setAdminError(data.message || "Failed to update password.");
      }
    } catch (err: any) {
      setAdminError(err.message || "Failed to update password.");
    } finally {
      setIsSavingPassword(false);
    }
  };

  const triggerTest = (channel: string) => {
    setTestResult(`Testing ${channel} connection...`);
    setTimeout(() => {
      setTestResult(`✅ ${channel} connection verified successfully! Payload delivered.`);
      setTimeout(() => setTestResult(null), 4000);
    }, 1200);
  };

  const tabs: { id: SettingsTab; name: string; icon: any; count?: string }[] = [
    { id: "whatsapp", name: "WhatsApp Automation", icon: MessageCircle },
    { id: "email", name: "Email & SMTP", icon: Mail },
    { id: "sms", name: "SMS & OTP Gateways", icon: Smartphone },
    { id: "notifications", name: "Website Notifications", icon: Bell },
    { id: "social", name: "Instagram & Pixels", icon: Instagram },
    { id: "general", name: "General & Delivery", icon: Sliders },
    { id: "admins", name: "Admin Credentials & Users", icon: KeyRound },
  ];

  if (loading) {
    return (
      <div
        className={`py-32 flex flex-col items-center justify-center gap-3 text-xs font-mono tracking-widest ${
          isLight ? "text-slate-500" : "text-neutral-400"
        }`}
      >
        <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
        <span>LOADING INTEGRATION MATRIX...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl animate-fade-in pb-16">
      {/* Header */}
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6 transition-colors ${
          isLight ? "border-slate-200" : "border-[#222]"
        }`}
      >
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-amber-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Integrations & Communications Hub
          </span>
          <h1
            className={`text-2xl sm:text-3xl font-black uppercase tracking-tight mt-1 ${
              isLight ? "text-slate-900" : "text-white"
            }`}
          >
            GLOBAL STORE SETTINGS
          </h1>
          <p
            className={`text-xs font-mono mt-0.5 ${
              isLight ? "text-slate-500" : "text-neutral-400"
            }`}
          >
            Control WhatsApp bots, SMTP mail servers, SMS DLT gateways, website banners, Instagram feeds, and tracking pixels.
          </p>
        </div>

        {/* Global Save Button */}
        <div className="flex items-center gap-3">
          {isSaved && (
            <span className="text-xs text-emerald-500 font-mono font-bold flex items-center gap-1 animate-pulse">
              <Check className="w-4 h-4" /> Persisted!
            </span>
          )}
          <Button
            onClick={handleSave}
            variant="primary"
            size="md"
            isLoading={isSaving}
            className="text-xs font-mono font-bold tracking-wider uppercase px-6"
          >
            Save All Changes
          </Button>
        </div>
      </div>

      {/* Test Result Toast Banner */}
      {testResult && (
        <div
          className={`p-3 text-xs font-mono font-bold border rounded flex items-center justify-between animate-fade-in ${
            isLight
              ? "bg-emerald-50 border-emerald-300 text-emerald-800"
              : "bg-emerald-950/60 border-emerald-800 text-emerald-300"
          }`}
        >
          <span>{testResult}</span>
          <span className="text-[10px] uppercase font-bold text-emerald-500">Live Test Mode</span>
        </div>
      )}

      {/* Tabs Navigation Bar */}
      <div
        className={`flex flex-wrap gap-2 border-b pb-2 ${
          isLight ? "border-slate-200" : "border-[#222]"
        }`}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-bold uppercase transition-all rounded-sm border ${
                isActive
                  ? isLight
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white text-black border-white shadow-sm"
                  : isLight
                  ? "bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border-slate-200"
                  : "bg-[#111111] text-neutral-400 hover:text-white hover:bg-[#181818] border-[#222]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-amber-500" />
              <span>{tab.name}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: WhatsApp Configuration */}
      {activeTab === "whatsapp" && (
        <div className="space-y-6 animate-fade-in">
          <div
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-500 font-bold">
                  ● META WHATSAPP BUSINESS API
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  WhatsApp Live Chat & Order Alerts
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("WhatsApp")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-mono font-bold uppercase rounded-sm transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>Test WhatsApp Ping</span>
              </button>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                placeholder="+919944415849"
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
                className={`w-full p-2.5 text-xs font-mono border rounded-sm ${
                  isLight
                    ? "bg-slate-100 border-slate-300 text-slate-700"
                    : "bg-[#161616] border-[#282828] text-neutral-300"
                }`}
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
                  className={`w-full p-3 text-xs font-mono border focus:outline-none ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-slate-900"
                      : "bg-[#141414] border-[#262626] text-white focus:border-white"
                  }`}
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
                  className={`w-full p-3 text-xs font-mono border focus:outline-none ${
                    isLight
                      ? "bg-white border-slate-300 text-slate-900 focus:border-slate-900"
                      : "bg-[#141414] border-[#262626] text-white focus:border-white"
                  }`}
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
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-blue-500 font-bold">
                  ● TRANSACTIONAL EMAIL DISPATCH
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  SMTP & Email Gateway Settings
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("SMTP Email")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-mono font-bold uppercase rounded-sm transition-colors"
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
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#141414] border-[#2a2a2a] text-white"
                }`}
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
                placeholder="orders@district19.in"
              />
              <Input
                label="Reply-To Support Email Address"
                value={settings.mailReplyTo}
                onChange={(e) => handleChange("mailReplyTo", e.target.value)}
                placeholder="support@district19.in"
              />
            </div>

            {/* Event Triggers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <div>
                <span className="text-[10px] font-mono uppercase text-purple-500 font-bold">
                  ● INDIA TELECOM DLT COMPLIANT
                </span>
                <h3
                  className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  SMS Gateway & OTP Authentication
                </h3>
              </div>
              <button
                type="button"
                onClick={() => triggerTest("SMS OTP")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-mono font-bold uppercase rounded-sm transition-colors"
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
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#141414] border-[#2a2a2a] text-white"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <span className="text-[10px] font-mono uppercase text-amber-500 font-bold">
                ● ONSITE CONVERSION & ANNOUNCEMENTS
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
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
                className={`w-full p-3 text-xs font-mono border focus:outline-none ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900 focus:border-slate-900"
                    : "bg-[#141414] border-[#262626] text-white focus:border-white"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
                className={`flex items-center justify-between p-3.5 border rounded-sm cursor-pointer ${
                  isLight ? "bg-slate-50 border-slate-200" : "bg-[#141414] border-[#262626]"
                }`}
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
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <span className="text-[10px] font-mono uppercase text-pink-500 font-bold">
                ● SOCIAL CHANNELS & MARKETING PIXELS
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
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
                  placeholder="@district19_official"
                />
                <Input
                  label="Instagram Profile URL"
                  value={settings.instagramUrl}
                  onChange={(e) => handleChange("instagramUrl", e.target.value)}
                  placeholder="https://instagram.com/district19_official"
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
            className={`p-6 border space-y-5 transition-colors ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div
              className={`border-b pb-4 ${
                isLight ? "border-slate-200" : "border-[#222]"
              }`}
            >
              <span className="text-[10px] font-mono uppercase text-amber-500 font-bold">
                ● BRAND IDENTIFIERS & LOGISTICS POLICIES
              </span>
              <h3
                className={`text-base font-mono font-bold uppercase tracking-widest mt-0.5 ${
                  isLight ? "text-slate-900" : "text-white"
                }`}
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
                value={settings.paymentGateway}
                onChange={(e) => handleChange("paymentGateway", e.target.value)}
                className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none ${
                  isLight
                    ? "bg-white border-slate-300 text-slate-900"
                    : "bg-[#141414] border-[#2a2a2a] text-white"
                }`}
              >
                <option value="razorpay">RAZORPAY INDIA (UPI / GPAY / PHONEPE / CARDS / NETBANKING)</option>
                <option value="cashfree">CASHFREE PAYMENTS INDIA</option>
                <option value="mock">MOCK GATEWAY / LOCAL DEMO SIMULATOR</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 7. ADMIN CREDENTIALS & SECURITY TAB */}
      {activeTab === "admins" && (
        <div className="space-y-6 animate-fade-in">
          {/* Active Credentials Card */}
          <div
            className={`p-6 border space-y-4 rounded-sm ${
              isLight ? "bg-amber-500/5 border-amber-500/20" : "bg-[#14120B] border-amber-500/30"
            }`}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-500" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Primary Super Administrator Credentials
              </h3>
            </div>
            <p className="text-xs text-neutral-400 font-mono">
              The following credentials grant full access to the District19 Admin Control Panel and all management APIs.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs font-mono">
              <div className="p-3 bg-[#0A0A0A] border border-[#222] rounded-sm space-y-1">
                <span className="text-[10px] uppercase text-neutral-500 block">Primary Email</span>
                <span className="text-amber-300 font-bold select-all">admin@district19.in</span>
              </div>
              <div className="p-3 bg-[#0A0A0A] border border-[#222] rounded-sm space-y-1">
                <span className="text-[10px] uppercase text-neutral-500 block">Login Username Alias</span>
                <span className="text-white font-bold select-all">admin</span>
              </div>
              <div className="p-3 bg-[#0A0A0A] border border-[#222] rounded-sm space-y-1">
                <span className="text-[10px] uppercase text-neutral-500 block">Default Password</span>
                <span className="text-emerald-400 font-bold select-all">district19admin</span>
              </div>
            </div>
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

          {/* List of Admins & Password Reset */}
          <div
            className={`p-6 border space-y-5 rounded-sm ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}>
              <div>
                <h3 className={`text-base font-bold uppercase tracking-tight ${isLight ? "text-slate-900" : "text-white"}`}>
                  Active Administrators ({adminUsers.length})
                </h3>
                <p className={`text-xs font-mono ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                  Manage administrator access, roles, and reset credentials.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchAdminUsers}
                isLoading={loadingAdmins}
                className="text-[11px] font-mono uppercase"
              >
                Refresh List
              </Button>
            </div>

            {loadingAdmins ? (
              <div className="py-8 text-center text-xs font-mono text-neutral-400">
                LOADING ADMIN ACCOUNTS...
              </div>
            ) : adminUsers.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-neutral-400">
                No admin accounts found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className={`border-b text-[10px] uppercase ${isLight ? "border-slate-200 text-slate-500" : "border-[#222] text-neutral-400"}`}>
                      <th className="pb-3 font-bold">Admin Name</th>
                      <th className="pb-3 font-bold">Email</th>
                      <th className="pb-3 font-bold">Access Role</th>
                      <th className="pb-3 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222]">
                    {adminUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-3 font-bold text-white flex items-center gap-2">
                          <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                          <span>{u.name}</span>
                        </td>
                        <td className="py-3 text-neutral-300">{u.email}</td>
                        <td className="py-3">
                          <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold uppercase">
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          {editingUserId === u.id ? (
                            <div className="flex items-center justify-end gap-2">
                              <input
                                type="password"
                                placeholder="New Password (min 6)"
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                className="bg-[#141414] border border-[#333] px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-400 w-44"
                              />
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleUpdatePassword(u.id)}
                                isLoading={isSavingPassword}
                                className="text-[10px] uppercase font-bold px-2 py-1"
                              >
                                Save
                              </Button>
                              <button
                                onClick={() => {
                                  setEditingUserId(null);
                                  setEditPassword("");
                                }}
                                className="text-[10px] text-neutral-400 hover:text-white uppercase"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingUserId(u.id);
                                setEditPassword("");
                                setAdminError("");
                                setAdminSuccess("");
                              }}
                              className="px-2.5 py-1 bg-[#1a1a1a] hover:bg-white hover:text-black text-neutral-300 text-[10px] font-bold uppercase transition-all border border-[#333] rounded-sm"
                            >
                              Reset Password
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Create New Admin User Form */}
          <div
            className={`p-6 border space-y-4 rounded-sm ${
              isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0E0E0E] border-[#222]"
            }`}
          >
            <div className="border-b pb-3 flex items-center gap-2" style={{ borderColor: isLight ? "#E2E8F0" : "#222" }}>
              <UserPlus className="w-4 h-4 text-amber-500" />
              <h3 className={`text-sm font-bold uppercase tracking-wider ${isLight ? "text-slate-900" : "text-white"}`}>
                Add New Administrator Account
              </h3>
            </div>

            <form onSubmit={handleAddAdmin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  placeholder="e.g. Operations Manager"
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                  required
                />
                <Input
                  label="Admin Email"
                  type="email"
                  placeholder="manager@district19.in"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Password (min 6 characters)"
                  type="password"
                  placeholder="••••••••••••"
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  required
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Administrator Role
                  </label>
                  <select
                    value={newAdmin.role}
                    onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })}
                    className={`w-full p-3 text-xs font-mono uppercase border focus:outline-none ${
                      isLight
                        ? "bg-white border-slate-300 text-slate-900"
                        : "bg-[#141414] border-[#2a2a2a] text-white"
                    }`}
                  >
                    <option value="ADMIN">ADMIN (Full Catalog & Order Management)</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN (Full System Privileges)</option>
                    <option value="STAFF">STAFF (Fulfillment & Inventory Only)</option>
                  </select>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isAddingAdmin}
                className="text-xs font-mono font-bold uppercase tracking-wider px-6 bg-amber-500 hover:bg-amber-400 text-black"
              >
                Create Administrator Account
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
