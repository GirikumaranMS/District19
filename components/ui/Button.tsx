import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "link" | "icon" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

const BUTTON_BASE =
  "group/btn inline-flex items-center justify-center gap-2 rounded-[4px] font-sans text-[13px] font-medium uppercase tracking-[0.06em] transition-[background-color,border-color,color,transform,opacity] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A] disabled:opacity-50 disabled:pointer-events-none select-none active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 [&_.btn-arrow]:transition-transform [&_.btn-arrow]:duration-150 [&_.btn-arrow]:ease-out hover:[&_.btn-arrow]:translate-x-1 motion-reduce:hover:[&_.btn-arrow]:translate-x-0";

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary: "bg-amber-400 text-[#0A0A0A] hover:bg-amber-300 border border-amber-400 hover:border-amber-300",
  accent: "bg-amber-400 text-[#0A0A0A] hover:bg-amber-300 border border-amber-400 hover:border-amber-300",
  secondary: "bg-transparent text-[#F5F5F5] border border-white/15 hover:border-white hover:bg-white/5",
  outline: "bg-transparent text-[#F5F5F5] border border-white/15 hover:border-white hover:bg-white/5",
  ghost: "bg-transparent text-[#A3A3A3] hover:text-[#F5F5F5] hover:bg-white/5 border border-transparent",
  link: "bg-transparent text-[#F5F5F5] hover:text-amber-400 underline underline-offset-4 border border-transparent h-auto px-0 py-1",
  icon: "bg-[#161616] text-[#F5F5F5] border border-white/10 hover:border-white/25 hover:bg-white/5",
  danger: "bg-red-600 text-white hover:bg-red-500 border border-red-600",
};

const BUTTON_SIZES: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3.5",
  md: "h-11 px-5",
  lg: "h-[52px] px-7",
  icon: "h-11 w-11 p-0",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
} = {}) {
  return cn(BUTTON_BASE, variant !== "link" && BUTTON_SIZES[size], BUTTON_VARIANTS[variant], className);
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={buttonClasses({ variant, size, className })}
        {...props}
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <svg
              className="animate-spin motion-reduce:animate-none h-4 w-4 text-current"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Loading...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
