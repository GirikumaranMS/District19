/**
 * Homepage lookbook ("Made in the District"): blank oversized boxy tee studio renders
 * paired with crisp vector / transparent PNG overlays in code (never baked/garbled).
 */
export type LookbookLayout = "hero" | "square" | "wide";

export interface LookbookSwatch {
  label: string;
  hex: string;
  href: string;
}

export interface LookbookShot {
  id: string;
  image: string;
  width: number;
  height: number;
  layout: LookbookLayout;
  title: string;
  caption: string;
  alt: string;
  href: string;
  ctaLabel: string;
  swatches?: LookbookSwatch[];
}

export const LOOKBOOK: LookbookShot[] = [
  {
    id: "back-crest",
    image: "/images/lookbook/back-crest.webp",
    width: 1200,
    height: 1200,
    layout: "hero",
    title: "Back Crest",
    caption: "Black boxy tee · full back print",
    alt: "Blank Obsidian Black District19 oversized boxy tee seen from the back with drop shoulders and thick ribbed collar, overlaid with the District19 crest emblem",
    href: "/customize?color=black&placement=back",
    ctaLabel: "Customize this look",
  },
  {
    id: "type-bone",
    image: "/images/lookbook/type-bone.webp",
    width: 1200,
    height: 1200,
    layout: "square",
    title: "Type Study",
    caption: "Bone · front chest type",
    alt: "Blank Bone District19 oversized boxy tee with dropped shoulders and black DISTRICT 19 chest typography overlay",
    href: "/customize?color=bone&placement=front_custom",
    ctaLabel: "Customize this look",
  },
  {
    id: "amber-front",
    image: "/images/lookbook/identity-charcoal.webp",
    width: 1200,
    height: 1200,
    layout: "square",
    title: "Amber Front",
    caption: "Charcoal · amber front print",
    alt: "Blank Charcoal District19 oversized boxy tee with amber WEAR YOUR IDENTITY chest typography overlay",
    href: "/customize?color=charcoal&placement=front_custom",
    ctaLabel: "Customize this look",
  },
  {
    id: "pick-your-colour",
    image: "/images/lookbook/lineup.webp",
    width: 1600,
    height: 760,
    layout: "wide",
    title: "Pick Your Colour",
    caption: "Signature left chest crest",
    alt: "Lineup of three blank District19 oversized boxy tees in Olive, Black, and Rust, each overlaid with a left-chest District19 crest",
    href: "/customize?color=olive&placement=brand_logo",
    ctaLabel: "Customize this look",
    swatches: [
      {
        label: "Olive",
        hex: "#4D5D43",
        href: "/customize?color=olive&placement=brand_logo",
      },
      {
        label: "Black",
        hex: "#1A1B1F",
        href: "/customize?color=black&placement=brand_logo",
      },
      {
        label: "Rust",
        hex: "#9E3B2B",
        href: "/customize?color=rust&placement=brand_logo",
      },
    ],
  },
];
