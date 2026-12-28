import React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { authApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().optional(),
});

const forgotSchema = z.object({
  email: z.string().email("Enter a valid email"),
});

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    try {
      const res = await authApi.login(values);
      setSession(res.data.accessToken, res.data.user);
      toast.success(`Welcome back, ${res.data.user.fullName}`);
      navigate(res.data.user.role === "customer" ? "/account" : "/admin");
    } catch (err: any) {
      toast.error(err?.message || "Invalid credentials");
    }
  };

  return (
    <div className="d19-container py-16 flex justify-center">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111111] p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            MEMBER ACCESS
          </span>
          <h1 className="text-2xl font-black uppercase text-white">Sign In</h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Email</span>
            <input
              type="email"
              {...register("email")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.email && <span className="text-red-400 text-[11px]">{errors.email.message}</span>}
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Password</span>
            <input
              type="password"
              {...register("password")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.password && (
              <span className="text-red-400 text-[11px]">{errors.password.message}</span>
            )}
          </label>

          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Signing In..." : "Sign In"}
          </Button>
        </form>

        <div className="flex justify-between text-xs text-[#A3A3A3]">
          <Link to="/forgot-password" className="hover:text-amber-400">
            Forgot password?
          </Link>
          <Link to="/register" className="text-amber-400 hover:underline">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    try {
      const res = await authApi.register(values);
      toast.success(
        res.data.verificationRequired
          ? "Account created! Check your email to verify before signing in."
          : "Account created! You can now sign in."
      );
      navigate("/login");
    } catch (err: any) {
      toast.error(err?.message || "Registration failed");
    }
  };

  return (
    <div className="d19-container py-16 flex justify-center">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111111] p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            DISTRICT19 CREW
          </span>
          <h1 className="text-2xl font-black uppercase text-white">Create Your Account</h1>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Full Name</span>
            <input
              type="text"
              {...register("fullName")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.fullName && (
              <span className="text-red-400 text-[11px]">{errors.fullName.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Email</span>
            <input
              type="email"
              {...register("email")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.email && <span className="text-red-400 text-[11px]">{errors.email.message}</span>}
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Phone (Optional)</span>
            <input
              type="tel"
              placeholder="+91 94453 77955"
              {...register("phone")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Password (8+ chars)</span>
            <input
              type="password"
              {...register("password")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.password && (
              <span className="text-red-400 text-[11px]">{errors.password.message}</span>
            )}
          </label>

          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </Button>
        </form>

        <p className="text-xs text-[#A3A3A3] text-center">
          Already registered?{" "}
          <Link to="/login" className="text-amber-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    try {
      const res = await authApi.forgotPassword(values.email);
      toast.success(res.data.message);
    } catch (err: any) {
      toast.error(err?.message || "Failed to send reset instructions");
    }
  };

  return (
    <div className="d19-container py-16 flex justify-center">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111111] p-6 sm:p-8 space-y-6">
        <h1 className="text-2xl font-black uppercase text-white">Reset Password</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <label className="block space-y-1 text-xs">
            <span className="font-mono uppercase text-neutral-400">Account Email</span>
            <input
              type="email"
              {...register("email")}
              className="w-full h-11 rounded-md bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            {errors.email && <span className="text-red-400 text-[11px]">{errors.email.message}</span>}
          </label>
          <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </Button>
        </form>
      </div>
    </div>
  );
}
