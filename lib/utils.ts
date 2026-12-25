import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatCurrency(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

export function generateOrderNumber(): string {
  const prefix = "D19";
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${timestamp}-${random}`;
}

export function formatDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export interface TimeGreeting {
  greeting: string;
  subtext: string;
  icon: string;
}

export function getTimeGreeting(name?: string): TimeGreeting {
  const hour = new Date().getHours();
  const displayName = name ? `, ${name.toUpperCase()}` : "";

  if (hour >= 5 && hour < 12) {
    return {
      greeting: `GOOD MORNING${displayName}`,
      subtext: "Fresh streetwear drops await you today.",
      icon: "☀️",
    };
  } else if (hour >= 12 && hour < 17) {
    return {
      greeting: `GOOD AFTERNOON${displayName}`,
      subtext: "Track your orders and explore the new collection.",
      icon: "🌤️",
    };
  } else if (hour >= 17 && hour < 22) {
    return {
      greeting: `GOOD EVENING${displayName}`,
      subtext: "Unwind with the latest District19 luxury drops.",
      icon: "🌆",
    };
  } else {
    return {
      greeting: `GOOD NIGHT${displayName}`,
      subtext: "Late night streetwear shopping in session.",
      icon: "🌙",
    };
  }
}

