import React from "react";

export interface WhatsAppIconProps {
  variant?: "outline" | "solid";
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Single source of truth for the District19 WhatsApp icon across storefront and admin.
 * - `solid`: official filled WhatsApp glyph
 * - `outline`: Tabler-style stroke glyph balanced in weight & optical scale to Footer Instagram/Mail icons
 */
export function WhatsAppIcon({
  variant = "solid",
  size = 20,
  className,
  title,
}: WhatsAppIconProps) {
  const a11yProps = title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const };

  if (variant === "outline") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="1.5 1.5 21 21"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.65}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
        className={className}
        {...a11yProps}
      >
        {title && <title>{title}</title>}
        <path d="M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9" />
        <path d="M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      focusable="false"
      className={className}
      {...a11yProps}
    >
      {title && <title>{title}</title>}
      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.391c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.828 14.125c-.25.703-1.422 1.344-1.953 1.422-.531.078-1.016.25-3.453-.719-2.906-1.156-4.766-4.109-4.906-4.297-.141-.188-1.172-1.563-1.172-2.984 0-1.422.734-2.125 1-2.406.266-.281.578-.359.766-.359.188 0 .391.016.563.016.172 0 .406-.078.641.484.25.578.828 2.016.906 2.172.078.156.125.344.016.547-.109.203-.156.328-.313.516-.156.188-.328.406-.469.547-.156.156-.328.328-.141.656.188.328.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.625 1.609.328.156.516.125.703-.094.188-.219.813-.953 1.031-1.281.219-.328.438-.266.734-.156.297.109 1.875.891 2.203 1.047.328.156.547.234.625.359.078.125.078.734-.172 1.438z" />
    </svg>
  );
}
